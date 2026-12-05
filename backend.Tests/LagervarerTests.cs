using Mealmate.Api.Controllers;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Tests;

// The matlager: putting things in, editing and removing them, and what happens to lagervarer when
// butikkvarer are merged or deleted. Calls the controllers directly with a fresh DbContext each time.
[Collection(PostgresCollection.Navn)]
public class LagervarerTests(PostgresFixture pg) : IAsyncLifetime
{
    public Task InitializeAsync() => pg.TømAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Legger_inn_med_ny_butikkvare_i_valgt_avdeling()
    {
        var liste = await LeggInn("kjøttdeig", Oppbevaring.Fryser, 400, Enhet.G, avdeling: Avdeling.KjøttOgFisk);

        var lagervare = Assert.Single(liste);
        Assert.Equal("Kjøttdeig", lagervare.Navn);
        Assert.Equal(Avdeling.KjøttOgFisk, lagervare.Avdeling);
        Assert.Equal(Oppbevaring.Fryser, lagervare.Oppbevaring);
        Assert.Equal(400m, lagervare.Mengde);
        Assert.True(lagervare.LagtInn > DateTime.UtcNow.AddMinutes(-1));
    }

    [Fact]
    public async Task Gjenbruker_butikkvaren_uansett_store_og_små_bokstaver()
    {
        await LeggInn("Ris", Oppbevaring.Kjøkkenskap);
        await LeggInn("ris", Oppbevaring.Bod);

        await using var db = pg.NyDb();
        Assert.Equal(1, await db.Butikkvarer.CountAsync());
    }

    [Fact]
    public async Task Samme_vare_i_samme_oppbevaring_blir_to_lagervarer()
    {
        await LeggInn("Kjøttdeig", Oppbevaring.Fryser, 1, Enhet.Pakke);
        var liste = await LeggInn("Kjøttdeig", Oppbevaring.Fryser, 1, Enhet.Pakke);

        Assert.Equal(2, liste.Count);
        Assert.True(liste[0].LagtInn <= liste[1].LagtInn); // oldest first
    }

    [Fact]
    public async Task Endring_beholder_lagt_inn()
    {
        var før = Assert.Single(await LeggInn("Kjøttdeig", Oppbevaring.Fryser, 400, Enhet.G));

        var etter = Assert.Single(await Resultat(c => c.Endre(før.Id,
            new EndreLagervareRequest(Oppbevaring.Kjøleskap, 200, Enhet.G, new DateOnly(2026, 12, 10)))));

        Assert.Equal(Oppbevaring.Kjøleskap, etter.Oppbevaring);
        Assert.Equal(200m, etter.Mengde);
        Assert.Equal(new DateOnly(2026, 12, 10), etter.BestFør);
        Assert.Equal(før.LagtInn, etter.LagtInn, TimeSpan.FromMilliseconds(1));
    }

    [Fact]
    public async Task Fjern_tar_bort_lagervaren()
    {
        var lagervare = Assert.Single(await LeggInn("Melk", Oppbevaring.Kjøleskap));

        Assert.Empty(await Resultat(c => c.Fjern(lagervare.Id)));
    }

    [Fact]
    public async Task Butikkvare_i_matlageret_kan_ikke_slettes()
    {
        var lagervare = Assert.Single(await LeggInn("Melk", Oppbevaring.Kjøleskap));

        await using var db = pg.NyDb();
        var svar = await new ButikkvarerController(db).DeleteButikkvare(lagervare.ButikkvareId);

        Assert.IsType<ConflictObjectResult>(svar);
    }

    [Fact]
    public async Task Sammenslåing_flytter_lagervarene()
    {
        var gammel = Assert.Single(await LeggInn("Meierismør", Oppbevaring.Kjøleskap));
        var smør = (await LeggInn("Smør", Oppbevaring.Kjøleskap)).Single(l => l.Navn == "Smør");

        await using (var db = pg.NyDb())
            await new ButikkvarerController(db).SlåSammen(gammel.ButikkvareId, new SlåSammenRequest(smør.ButikkvareId));

        var liste = await Resultat(c => c.GetLagervarer());
        Assert.Equal(2, liste.Count);
        Assert.All(liste, l => Assert.Equal("Smør", l.Navn));
    }

    [Fact]
    public async Task Legger_inn_flere_fra_handlelisten_og_hopper_over_ukjente()
    {
        var ris = Assert.Single(await LeggInn("Ris", Oppbevaring.Kjøkkenskap));
        await Resultat(c => c.Fjern(ris.Id)); // the butikkvare stays, the matlager is empty again

        var liste = await Resultat(c => c.LeggInnFraHandlelisten(new LeggInnFraHandlelistenRequest([
            new LagervareFraHandlelisten(ris.ButikkvareId, Oppbevaring.Bod, 1000, Enhet.G),
            new LagervareFraHandlelisten(Guid.NewGuid(), Oppbevaring.Fryser, null, null),
        ])));

        var lagt = Assert.Single(liste);
        Assert.Equal(Oppbevaring.Bod, lagt.Oppbevaring);
        Assert.Equal(1000m, lagt.Mengde);
    }

    [Fact]
    public async Task Vi_har_laget_dette_fjerner_brukt_opp_og_setter_det_som_ligger_igjen()
    {
        await LeggInn("Kjøttdeig", Oppbevaring.Fryser, 400, Enhet.G);
        await LeggInn("Ris", Oppbevaring.Kjøkkenskap, 1, Enhet.Kg);
        var liste = await LeggInn("Salt", Oppbevaring.Kjøkkenskap);
        var kjøttdeig = liste.Single(l => l.Navn == "Kjøttdeig");
        var ris = liste.Single(l => l.Navn == "Ris");
        var salt = liste.Single(l => l.Navn == "Salt");

        var etter = await Resultat(c => c.Bruk(new BrukLagervarerRequest(
            [kjøttdeig.Id, Guid.NewGuid()],
            [new LagervareIgjen(ris.Id, 0.6m), new LagervareIgjen(salt.Id, 3)])));

        Assert.Equal(["Ris", "Salt"], etter.Select(l => l.Navn));
        Assert.Equal(0.6m, etter.Single(l => l.Navn == "Ris").Mengde);
        Assert.Equal(Enhet.Kg, etter.Single(l => l.Navn == "Ris").Enhet);
        Assert.Null(etter.Single(l => l.Navn == "Salt").Mengde); // no enhet: amount left alone
    }

    // ---------- Helpers ----------

    private Task<List<LagervareDto>> LeggInn(string navn, Oppbevaring oppbevaring, decimal? mengde = null, Enhet? enhet = null, Avdeling? avdeling = null) =>
        Resultat(c => c.LeggInn(new LeggInnLagervareRequest(navn, avdeling, oppbevaring, mengde, enhet, null)));

    private async Task<List<LagervareDto>> Resultat(Func<LagervarerController, Task<IActionResult>> handling)
    {
        await using var db = pg.NyDb();
        var svar = Assert.IsType<OkObjectResult>(await handling(new LagervarerController(db)));
        return Assert.IsType<List<LagervareDto>>(svar.Value);
    }
}
