using Mealmate.Api.Controllers;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Tests;

// Antall per oppskrift in a måltid ("2 brød"). Calls the controller directly with a fresh DbContext each time.
[Collection(PostgresCollection.Navn)]
public class UkesmenyTests(PostgresFixture pg) : IAsyncLifetime
{
    private const string BrukerId = "bruker-1";
    private const string Uke = "2026-11-30";

    public Task InitializeAsync() => pg.TømAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task En_oppskrift_i_stykk_får_sitt_eget_antall_i_måltidet()
    {
        var mel = await Butikkvare("Hvetemel");
        var brød = await Oppskrift("Brød", 1, "brød", mel, 500);
        var taco = await Oppskrift("Taco", 4, null, mel, 100);

        // A new oppskrift gets its own number; one in porsjoner has no antall
        var måltid = await Lagre(new SaveMåltidRequest(4, null, [brød, taco]));
        Assert.Equal(1, måltid.Oppskrifter.Single(o => o.Id == brød).Antall);
        Assert.Null(måltid.Oppskrifter.Single(o => o.Id == taco).Antall);

        måltid = await Lagre(new SaveMåltidRequest(4, null, [brød, taco], Antall: new() { [brød] = 2, [taco] = 7 }));
        Assert.Equal(2, måltid.Oppskrifter.Single(o => o.Id == brød).Antall);
        Assert.Null(måltid.Oppskrifter.Single(o => o.Id == taco).Antall);

        // Saving without antall (e.g. a new notat) keeps it
        måltid = await Lagre(new SaveMåltidRequest(4, "Fredagstaco", [brød, taco]));
        Assert.Equal(2, måltid.Oppskrifter.Single(o => o.Id == brød).Antall);

        // On the handleliste: 2 brød × 500 g, and the taco at the måltid's 4 porsjoner (100 g)
        await using (var db = pg.NyDb())
            await new HandlelisteService(db).LeggTilMåltiderAsync([måltid.Id]);
        await using (var db = pg.NyDb())
            Assert.Equal(1100m, (await db.Kilder.SingleAsync()).Mengde);

        // Taking the brød out and back in starts again from its own number
        await Lagre(new SaveMåltidRequest(4, "Fredagstaco", [taco]));
        måltid = await Lagre(new SaveMåltidRequest(4, "Fredagstaco", [taco, brød]));
        Assert.Equal(1, måltid.Oppskrifter.Single(o => o.Id == brød).Antall);
    }

    private async Task<MåltidDto> Lagre(SaveMåltidRequest request)
    {
        await using var db = pg.NyDb();
        var svar = await new UkesmenyController(db, new HandlelisteService(db))
            .SaveMåltid(Uke, DayOfWeek.Friday, Måltidstype.Middag, request);
        return Assert.IsType<MåltidDto>(Assert.IsType<OkObjectResult>(svar).Value);
    }

    private async Task<Guid> Butikkvare(string navn)
    {
        await using var db = pg.NyDb();
        var vare = new Butikkvare { Navn = navn, Avdeling = Avdeling.Annet };
        db.Butikkvarer.Add(vare);
        await db.SaveChangesAsync();
        return vare.Id;
    }

    private async Task<Guid> Oppskrift(string tittel, int porsjoner, string? stykk, Guid butikkvare, decimal gram)
    {
        await using var db = pg.NyDb();
        if (await db.Users.FindAsync(BrukerId) is null)
            db.Users.Add(new AppUser { Id = BrukerId, UserName = "test", DisplayName = "Test" });
        var oppskrift = new Oppskrift
        {
            Tittel = tittel,
            Porsjoner = porsjoner,
            Stykk = stykk,
            OpprettetAvId = BrukerId,
            Ingredienser = [new Ingrediens { ButikkvareId = butikkvare, Mengde = gram, Enhet = Enhet.G }],
        };
        db.Oppskrifter.Add(oppskrift);
        await db.SaveChangesAsync();
        return oppskrift.Id;
    }
}
