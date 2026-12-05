using Mealmate.Api.Controllers;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Tests;

// Laget / aldri laget før on oppskrifter. Calls the controller directly with a fresh DbContext each time.
[Collection(PostgresCollection.Navn)]
public class OppskrifterTests(PostgresFixture pg) : IAsyncLifetime
{
    private const string BrukerId = "bruker-1";

    public Task InitializeAsync() => pg.TømAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task Ny_oppskrift_er_aldri_laget_før()
    {
        var id = await Oppskrift("Havregrøt");

        await using var db = pg.NyDb();
        Assert.False((await db.Oppskrifter.SingleAsync(o => o.Id == id)).Laget);
    }

    [Fact]
    public async Task Merker_flere_som_laget_og_en_tilbake()
    {
        var grøt = await Oppskrift("Havregrøt");
        var taco = await Oppskrift("Taco");
        var suppe = await Oppskrift("Suppe");

        await SettLaget([grøt, taco, Guid.NewGuid()], true);
        await SettLaget([taco], false);

        await using var db = pg.NyDb();
        var laget = await db.Oppskrifter.Where(o => o.Laget).Select(o => o.Id).ToListAsync();
        Assert.Equal([grøt], laget);
        Assert.DoesNotContain(suppe, laget);
    }

    private async Task SettLaget(List<Guid> ider, bool laget)
    {
        await using var db = pg.NyDb();
        await new OppskrifterController(db, new HandlelisteService(db)).SettLaget(new LagetRequest(ider, laget));
    }

    private async Task<Guid> Oppskrift(string tittel)
    {
        await using var db = pg.NyDb();
        if (await db.Users.FindAsync(BrukerId) is null)
            db.Users.Add(new AppUser { Id = BrukerId, UserName = "test", DisplayName = "Test" });
        var oppskrift = new Oppskrift { Tittel = tittel, Porsjoner = 2, OpprettetAvId = BrukerId };
        db.Oppskrifter.Add(oppskrift);
        await db.SaveChangesAsync();
        return oppskrift.Id;
    }
}
