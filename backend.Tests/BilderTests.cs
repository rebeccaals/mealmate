using Mealmate.Api.Controllers;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Tests;

// Photos on oppskrifter: uploading, the order (first = on the card), deleting, and fetching one.
[Collection(PostgresCollection.Navn)]
public class BilderTests(PostgresFixture pg) : IAsyncLifetime
{
    private const string BrukerId = "bruker-1";

    public Task InitializeAsync() => pg.TømAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Laster_opp_i_rekkefølge_og_første_er_forsidebildet()
    {
        var oppskrift = await Oppskrift();
        var etter1 = await LastOpp(oppskrift, [1, 2, 3]);
        var etter2 = await LastOpp(oppskrift, [4, 5]);

        Assert.Single(etter1);
        Assert.Equal(2, etter2.Count);
        Assert.Equal(etter1[0], etter2[0]);
        Assert.Equal(etter2[0], await Forsidebilde(oppskrift));

        await using var db = pg.NyDb();
        var fil = Assert.IsType<FileContentResult>(await new BilderController(db).Hent(etter2[1]));
        Assert.Equal([4, 5], fil.FileContents);
        Assert.Equal("image/jpeg", fil.ContentType);
    }

    [Fact]
    public async Task Ny_rekkefølge_bytter_forsidebildet()
    {
        var oppskrift = await Oppskrift();
        await LastOpp(oppskrift, [1]);
        var bilder = await LastOpp(oppskrift, [2]);

        await using (var db = pg.NyDb())
            await new BilderController(db).EndreRekkefølge(oppskrift, new BildeRekkefølgeRequest([bilder[1], bilder[0]]));

        Assert.Equal(bilder[1], await Forsidebilde(oppskrift));
    }

    [Fact]
    public async Task Sletting_tar_bort_bildet_og_oppskriften_tar_med_seg_resten()
    {
        var oppskrift = await Oppskrift();
        await LastOpp(oppskrift, [1]);
        var bilder = await LastOpp(oppskrift, [2]);

        await using (var db = pg.NyDb())
        {
            var svar = Assert.IsType<OkObjectResult>(await new BilderController(db).Slett(oppskrift, bilder[0]));
            Assert.Equal([bilder[1]], Assert.IsType<List<Guid>>(svar.Value));
        }
        await using (var db = pg.NyDb())
            await new OppskrifterController(db, new HandlelisteService(db)).DeleteOppskrift(oppskrift);

        await using var sjekk = pg.NyDb();
        Assert.Equal(0, await sjekk.OppskriftBilder.CountAsync());
    }

    [Fact]
    public async Task Avviser_andre_filtyper()
    {
        var oppskrift = await Oppskrift();
        await using var db = pg.NyDb();
        var svar = await new BilderController(db).LastOpp(oppskrift, Fil([1], "application/pdf"));
        Assert.IsType<BadRequestObjectResult>(svar);
    }

    // ---------- Helpers ----------

    private static FormFile Fil(byte[] innhold, string type = "image/jpeg") =>
        new(new MemoryStream(innhold), 0, innhold.Length, "fil", "bilde.jpg") { Headers = new HeaderDictionary(), ContentType = type };

    private async Task<List<Guid>> LastOpp(Guid oppskrift, byte[] innhold)
    {
        await using var db = pg.NyDb();
        var svar = Assert.IsType<OkObjectResult>(await new BilderController(db).LastOpp(oppskrift, Fil(innhold)));
        return Assert.IsType<List<Guid>>(svar.Value);
    }

    private async Task<Guid?> Forsidebilde(Guid oppskrift)
    {
        await using var db = pg.NyDb();
        var svar = Assert.IsType<OkObjectResult>(await new OppskrifterController(db, new HandlelisteService(db)).GetOppskrifter());
        return Assert.IsType<List<OppskriftListDto>>(svar.Value).Single(o => o.Id == oppskrift).Forsidebilde;
    }

    private async Task<Guid> Oppskrift()
    {
        await using var db = pg.NyDb();
        if (await db.Users.FindAsync(BrukerId) is null)
            db.Users.Add(new AppUser { Id = BrukerId, UserName = "test", DisplayName = "Test" });
        var oppskrift = new Oppskrift { Tittel = "Havregrøt", Porsjoner = 2, OpprettetAvId = BrukerId };
        db.Oppskrifter.Add(oppskrift);
        await db.SaveChangesAsync();
        return oppskrift.Id;
    }
}
