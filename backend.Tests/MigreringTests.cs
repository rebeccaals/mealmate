using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Mealmate.Api.Tests;

// Migrations that move data (edited by hand), run against a database of their own: migrate to just
// before, put in data the old way, then migrate on and check it was moved.
[Collection(PostgresCollection.Navn)]
public class MigreringTests(PostgresFixture pg)
{
    [Fact]
    public async Task Kategorier_flyttes_fra_oppskrifter_til_måltidene_de_står_i()
    {
        await using var db = pg.NyDb("migrering_kategorier");
        await db.Database.EnsureDeletedAsync();
        var migrator = db.GetService<IMigrator>();
        await migrator.MigrateAsync("20261205121658_OppskriftBilder");

        Guid kategori = Guid.NewGuid(), oppskrift = Guid.NewGuid(), uten = Guid.NewGuid(),
            uke = Guid.NewGuid(), måltid = Guid.NewGuid(), annet = Guid.NewGuid();
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO "AspNetUsers" ("Id", "DisplayName", "AccessFailedCount", "EmailConfirmed", "LockoutEnabled", "PhoneNumberConfirmed", "TwoFactorEnabled")
            VALUES ('u', 'Test', 0, false, false, false, false);
            INSERT INTO "Kategorier" ("Id", "Navn", "Farge") VALUES ({kategori}, 'Mealprep', 'Rosa');
            INSERT INTO "Oppskrifter" ("Id", "Tittel", "Porsjoner", "Steg", "Opprettet", "OpprettetAvId", "Laget")
            VALUES ({oppskrift}, 'Havregrøt', 2, ARRAY['Kok']::text[], now(), 'u', false),
                   ({uten}, 'Taco', 4, ARRAY['Stek']::text[], now(), 'u', false);
            INSERT INTO "KategoriOppskrift" ("KategorierId", "OppskrifterId") VALUES ({kategori}, {oppskrift});
            INSERT INTO "Ukesmenyer" ("Id", "Ukestart") VALUES ({uke}, '2026-11-30');
            INSERT INTO "Måltider" ("Id", "Dag", "Måltidstype", "Porsjoner", "IHandlelisten", "UkesmenyId")
            VALUES ({måltid}, 1, 0, 2, false, {uke}), ({annet}, 1, 2, 2, false, {uke});
            INSERT INTO "MåltidOppskrift" ("MåltidId", "OppskriftId") VALUES ({måltid}, {oppskrift}), ({annet}, {uten});
            """);

        await migrator.MigrateAsync();

        var koblinger = await db.Database
            .SqlQuery<Guid>($"""SELECT "MåltiderId" AS "Value" FROM "KategoriMåltid" WHERE "KategorierId" = {kategori}""")
            .ToListAsync();
        Assert.Equal([måltid], koblinger);
        await db.Database.EnsureDeletedAsync();
    }
}
