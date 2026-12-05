using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Tests;

// How the handleliste follows the ukesmeny (ADR-006): adding måltider, keeping them in sync,
// taking them out, and "Legg til på nytt". Each step uses a fresh DbContext, like separate requests.
[Collection(PostgresCollection.Navn)]
public class HandlelisteServiceTests(PostgresFixture pg) : IAsyncLifetime
{
    private const string BrukerId = "bruker-1";

    public Task InitializeAsync() => pg.TømAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    // ---------- Adding måltider ----------

    [Fact]
    public async Task Legger_til_ingredienser_skalert_til_måltidets_porsjoner()
    {
        var kjøttdeig = await Butikkvare("Kjøttdeig");
        var taco = await Oppskrift("Taco", porsjoner: 4, (kjøttdeig, 400, Enhet.G));
        var måltid = await Måltid(porsjoner: 2, taco);

        await Service(s => s.LeggTilMåltiderAsync([måltid]));

        var kilde = Assert.Single(await Kilder(kjøttdeig));
        Assert.Equal(200m, kilde.Mengde);
        Assert.Equal(Enhet.G, kilde.Enhet);
        Assert.Equal(KildeType.Måltid, kilde.Type);
    }

    [Fact]
    public async Task En_oppskrift_i_stykk_skaleres_ikke_til_måltidets_porsjoner()
    {
        var mel = await Butikkvare("Hvetemel");
        var brød = await Oppskrift("Brød", porsjoner: 1, (mel, 500, Enhet.G));
        await SettStykk(brød, "brød");
        var måltid = await Måltid(porsjoner: 4, brød);

        await Service(s => s.LeggTilMåltiderAsync([måltid]));

        var kilde = Assert.Single(await Kilder(mel));
        Assert.Equal(500m, kilde.Mengde);
    }

    [Fact]
    public async Task Samme_vare_og_enhet_i_ett_måltid_blir_én_kilde()
    {
        var løk = await Butikkvare("Løk");
        var gryte = await Oppskrift("Gryte", porsjoner: 2, (løk, 1, Enhet.Stk));
        var salat = await Oppskrift("Salat", porsjoner: 2, (løk, 2, Enhet.Stk));
        var måltid = await Måltid(porsjoner: 2, gryte, salat);

        await Service(s => s.LeggTilMåltiderAsync([måltid]));

        var kilde = Assert.Single(await Kilder(løk));
        Assert.Equal(3m, kilde.Mengde);
    }

    [Fact]
    public async Task Ulike_enheter_blir_egne_kilder_på_samme_vare()
    {
        var smør = await Butikkvare("Smør");
        var kake = await Oppskrift("Kake", porsjoner: 2, (smør, 250, Enhet.G), (smør, 2, Enhet.Ss));
        var måltid = await Måltid(porsjoner: 2, kake);

        await Service(s => s.LeggTilMåltiderAsync([måltid]));

        await using var db = pg.NyDb();
        var vare = await db.Varer.Include(v => v.Kilder).SingleAsync();
        Assert.Equal(2, vare.Kilder.Count);
    }

    [Fact]
    public async Task To_måltider_med_samme_vare_gir_én_vare_med_to_kilder()
    {
        var ris = await Butikkvare("Ris");
        var oppskrift = await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G));
        var mandag = await Måltid(porsjoner: 2, oppskrift);
        var tirsdag = await Måltid(porsjoner: 2, oppskrift, dag: DayOfWeek.Tuesday);

        await Service(s => s.LeggTilMåltiderAsync([mandag, tirsdag]));

        await using var db = pg.NyDb();
        Assert.Equal(1, await db.Varer.CountAsync());
        Assert.Equal(2, (await Kilder(ris)).Count);
    }

    [Fact]
    public async Task Å_legge_til_samme_måltid_to_ganger_dobler_ikke()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G)));

        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));

        var kilde = Assert.Single(await Kilder(ris));
        Assert.Equal(200m, kilde.Mengde);
    }

    // ---------- Keeping the list in sync ----------

    [Fact]
    public async Task Endrede_porsjoner_oppdaterer_mengden()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));

        await using (var db = pg.NyDb())
        {
            (await db.Måltider.FindAsync(måltid))!.Porsjoner = 4;
            await db.SaveChangesAsync();
        }
        await Service(s => s.SynkMåltiderAsync([måltid]));

        var kilde = Assert.Single(await Kilder(ris));
        Assert.Equal(400m, kilde.Mengde);
    }

    [Fact]
    public async Task Synk_rører_ikke_avkryssede_varer_men_oppdaterer_kildene()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await KryssAv(ris, "200 g");

        await using (var db = pg.NyDb())
        {
            (await db.Måltider.FindAsync(måltid))!.Porsjoner = 3;
            await db.SaveChangesAsync();
        }
        await Service(s => s.SynkMåltiderAsync([måltid]));

        await using var les = pg.NyDb();
        var vare = await les.Varer.Include(v => v.Kilder).SingleAsync();
        Assert.True(vare.Avkrysset);
        Assert.Equal("200 g", vare.KjøptMengde);
        Assert.Equal(300m, Assert.Single(vare.Kilder).Mengde);
    }

    [Fact]
    public async Task Synk_ignorerer_måltider_som_ikke_er_i_handlelisten()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G)));

        await Service(s => s.SynkMåltiderAsync([måltid]));

        await using var db = pg.NyDb();
        Assert.Equal(0, await db.Varer.CountAsync());
    }

    // ---------- Taking måltider out ----------

    [Fact]
    public async Task Å_fjerne_et_måltid_fjerner_varene_men_ikke_avkryssede()
    {
        var ris = await Butikkvare("Ris");
        var løk = await Butikkvare("Løk");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Gryte", porsjoner: 2, (ris, 200, Enhet.G), (løk, 1, Enhet.Stk)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await KryssAv(løk, "1 stk");

        await Service(s => s.FjernMåltidAsync(måltid));

        await using var db = pg.NyDb();
        var igjen = await db.Varer.Include(v => v.Kilder).SingleAsync();
        Assert.Equal(løk, igjen.ButikkvareId);
        Assert.Empty(igjen.Kilder); // shows "trengs ikke lenger"
        Assert.False((await db.Måltider.FindAsync(måltid))!.IHandlelisten);
    }

    [Fact]
    public async Task Manuelle_kilder_blir_værende_når_måltidet_fjernes()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await Service(s => s.LeggTilManueltAsync(ris, 1, Enhet.Pakke, BrukerId));

        await Service(s => s.FjernMåltidAsync(måltid));

        var kilde = Assert.Single(await Kilder(ris));
        Assert.Equal(KildeType.Manuell, kilde.Type);
    }

    // ---------- After shopping, and "Legg til på nytt" ----------

    [Fact]
    public async Task Etter_fjern_handlede_legges_ikke_uken_til_igjen()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await KryssAv(ris, "200 g");
        await FjernHandlede();

        await Service(s => s.LeggTilMåltiderAsync([måltid]));

        await using var db = pg.NyDb();
        Assert.Equal(0, await db.Varer.CountAsync());
    }

    [Fact]
    public async Task Legg_til_på_nytt_henter_tilbake_slettede_varer()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 200, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await using (var db = pg.NyDb())
            await db.Varer.ExecuteDeleteAsync(); // "Fjern fra listen" on every vare

        await Service(s => s.LeggTilMåltiderPåNyttAsync([måltid]));

        var kilde = Assert.Single(await Kilder(ris));
        Assert.Equal(200m, kilde.Mengde);
    }

    [Fact]
    public async Task Legg_til_på_nytt_dobler_ikke_varer_som_fortsatt_står_på_listen()
    {
        var ris = await Butikkvare("Ris");
        var løk = await Butikkvare("Løk");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Gryte", porsjoner: 2, (ris, 200, Enhet.G), (løk, 1, Enhet.Stk)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await using (var db = pg.NyDb())
            await db.Varer.Where(v => v.ButikkvareId == løk).ExecuteDeleteAsync(); // only løk deleted

        await Service(s => s.LeggTilMåltiderPåNyttAsync([måltid]));

        Assert.Equal(200m, Assert.Single(await Kilder(ris)).Mengde);
        Assert.Equal(1m, Assert.Single(await Kilder(løk)).Mengde);
    }

    // ---------- Har hjemme ----------

    [Fact]
    public async Task Har_hjemme_erstattes_ved_ny_markering()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 500, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        var vareId = await VareId(ris);

        await Service(s => s.SettHarHjemmeAsync(vareId, [(200m, Enhet.G)]));
        await Service(s => s.SettHarHjemmeAsync(vareId, [(300m, Enhet.G)]));

        var mengde = Assert.Single(await HarHjemme(vareId));
        Assert.Equal(300m, mengde.Mengde);
    }

    [Fact]
    public async Task Har_hjemme_overlever_at_måltidet_endres()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 500, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        var vareId = await VareId(ris);
        await Service(s => s.SettHarHjemmeAsync(vareId, [(500m, Enhet.G)])); // "har alt" when 500 g was needed

        await using (var db = pg.NyDb())
        {
            (await db.Måltider.FindAsync(måltid))!.Porsjoner = 4;
            await db.SaveChangesAsync();
        }
        await Service(s => s.SynkMåltiderAsync([måltid]));

        // The need is now 1 kg and 500 g is still at home, so the app shows 500 g to buy
        Assert.Equal(1000m, Assert.Single(await Kilder(ris)).Mengde);
        Assert.Equal(500m, Assert.Single(await HarHjemme(vareId)).Mengde);
    }

    [Fact]
    public async Task Har_hjemme_på_ukjent_vare_gir_false()
    {
        await using var db = pg.NyDb();
        Assert.False(await new HandlelisteService(db).SettHarHjemmeAsync(Guid.NewGuid(), [(1m, Enhet.Stk)]));
    }

    [Fact]
    public async Task Fjern_handlede_fjerner_avkryssede_og_hjemmevarer_og_nullstiller_resten()
    {
        var ris = await Butikkvare("Ris");
        var løk = await Butikkvare("Løk");
        var melk = await Butikkvare("Melk");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Gryte", porsjoner: 2,
            (ris, 500, Enhet.G), (løk, 3, Enhet.Stk), (melk, 1, Enhet.L)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await KryssAv(melk, "1 l");
        var risId = await VareId(ris);
        var løkId = await VareId(løk);
        await Service(s => s.SettHarHjemmeAsync(risId, [(500m, Enhet.G)])); // har alt
        await Service(s => s.SettHarHjemmeAsync(løkId, [(2m, Enhet.Stk)])); // har noe, 1 løk not bought yet

        await Service(s => s.FjernHandledeAsync([risId]));

        await using var db = pg.NyDb();
        var igjen = await db.Varer.Include(v => v.HarHjemme).SingleAsync();
        Assert.Equal(løk, igjen.ButikkvareId);
        Assert.Empty(igjen.HarHjemme);
    }

    // ---------- Ikke funnet ----------

    [Fact]
    public async Task Ikke_funnet_krysser_ut_avkrysset()
    {
        var ris = await Butikkvare("Ris");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Ris", porsjoner: 2, (ris, 500, Enhet.G)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await KryssAv(ris, "500 g");
        var vareId = await VareId(ris);

        await Service(s => s.SettIkkeFunnetAsync(vareId, true));

        await using var db = pg.NyDb();
        var vare = await db.Varer.SingleAsync();
        Assert.True(vare.IkkeFunnet);
        Assert.False(vare.Avkrysset);
        Assert.Null(vare.KjøptMengde);
    }

    [Fact]
    public async Task Fjern_handlede_beholder_ikke_funnet_som_vanlig_vare()
    {
        var ris = await Butikkvare("Ris");
        var koriander = await Butikkvare("Koriander");
        var måltid = await Måltid(porsjoner: 2, await Oppskrift("Gryte", porsjoner: 2, (ris, 500, Enhet.G), (koriander, 1, Enhet.Pakke)));
        await Service(s => s.LeggTilMåltiderAsync([måltid]));
        await KryssAv(ris, "500 g");
        var korianderId = await VareId(koriander);
        await Service(s => s.SettIkkeFunnetAsync(korianderId, true));

        // Even if the app also sent it as a "har hjemme" vare, ikke funnet wins
        await Service(s => s.FjernHandledeAsync([korianderId]));

        await using var db = pg.NyDb();
        var igjen = await db.Varer.Include(v => v.Kilder).SingleAsync();
        Assert.Equal(koriander, igjen.ButikkvareId);
        Assert.False(igjen.IkkeFunnet);
        Assert.Single(igjen.Kilder);
    }

    // ---------- Helpers ----------

    private async Task<Guid> VareId(Guid butikkvareId)
    {
        await using var db = pg.NyDb();
        return await db.Varer.Where(v => v.ButikkvareId == butikkvareId).Select(v => v.Id).SingleAsync();
    }

    private async Task<List<HjemmeMengde>> HarHjemme(Guid vareId)
    {
        await using var db = pg.NyDb();
        return await db.HjemmeMengder.Where(h => h.VareId == vareId).ToListAsync();
    }

    private async Task Service(Func<HandlelisteService, Task> handling)
    {
        await using var db = pg.NyDb();
        await handling(new HandlelisteService(db));
    }

    private async Task<Guid> Butikkvare(string navn)
    {
        await using var db = pg.NyDb();
        var vare = new Butikkvare { Navn = navn };
        db.Butikkvarer.Add(vare);
        await db.SaveChangesAsync();
        return vare.Id;
    }

    private async Task SettStykk(Guid oppskriftId, string stykk)
    {
        await using var db = pg.NyDb();
        (await db.Oppskrifter.SingleAsync(o => o.Id == oppskriftId)).Stykk = stykk;
        await db.SaveChangesAsync();
    }

    private async Task<Guid> Oppskrift(string tittel, int porsjoner, params (Guid Butikkvare, decimal Mengde, Enhet Enhet)[] ingredienser)
    {
        await using var db = pg.NyDb();
        if (await db.Users.FindAsync(BrukerId) is null)
            db.Users.Add(new AppUser { Id = BrukerId, UserName = "test", DisplayName = "Test" });

        var oppskrift = new Oppskrift
        {
            Tittel = tittel,
            Porsjoner = porsjoner,
            OpprettetAvId = BrukerId,
            Ingredienser = ingredienser
                .Select((i, n) => new Ingrediens { Rekkefølge = n, ButikkvareId = i.Butikkvare, Mengde = i.Mengde, Enhet = i.Enhet })
                .ToList(),
        };
        db.Oppskrifter.Add(oppskrift);
        await db.SaveChangesAsync();
        return oppskrift.Id;
    }

    // A middag in the week of 2026-11-30 with one or two oppskrifter
    private async Task<Guid> Måltid(int porsjoner, Guid oppskrift, Guid? oppskrift2 = null, DayOfWeek dag = DayOfWeek.Monday)
    {
        Guid[] oppskrifter = oppskrift2 is { } o2 ? [oppskrift, o2] : [oppskrift];

        await using var db = pg.NyDb();
        var uke = new DateOnly(2026, 11, 30);
        var ukesmeny = await db.Ukesmenyer.SingleOrDefaultAsync(u => u.Ukestart == uke);
        if (ukesmeny is null)
        {
            ukesmeny = new Ukesmeny { Ukestart = uke };
            db.Ukesmenyer.Add(ukesmeny);
        }

        var måltid = new Måltid
        {
            Ukesmeny = ukesmeny,
            Dag = dag,
            Måltidstype = Måltidstype.Middag,
            Porsjoner = porsjoner,
            Oppskrifter = await db.Oppskrifter.Where(o => oppskrifter.Contains(o.Id)).ToListAsync(),
        };
        db.Måltider.Add(måltid);
        await db.SaveChangesAsync();
        return måltid.Id;
    }

    private async Task<List<Kilde>> Kilder(Guid butikkvareId)
    {
        await using var db = pg.NyDb();
        return await db.Kilder.Where(k => k.Vare.ButikkvareId == butikkvareId).ToListAsync();
    }

    // What the "kryss av" endpoint does
    private async Task KryssAv(Guid butikkvareId, string kjøptMengde)
    {
        await using var db = pg.NyDb();
        var vare = await db.Varer.SingleAsync(v => v.ButikkvareId == butikkvareId);
        vare.Avkrysset = true;
        vare.KjøptMengde = kjøptMengde;
        await db.SaveChangesAsync();
    }

    // What "Fjern handlede" does
    private async Task FjernHandlede()
    {
        await using var db = pg.NyDb();
        await db.Varer.Where(v => v.Avkrysset).ExecuteDeleteAsync();
    }
}
