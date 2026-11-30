using Mealmate.Api.Data;
using Microsoft.EntityFrameworkCore;
using Testcontainers.PostgreSql;

namespace Mealmate.Api.Tests;

// One real Postgres (in Docker) for the whole test run, with the app's migrations applied.
// Each test starts by emptying the tables (TømAsync), so tests don't see each other's data.
public class PostgresFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer container = new PostgreSqlBuilder("postgres:17").Build();

    public async Task InitializeAsync()
    {
        await container.StartAsync();
        await using var db = NyDb();
        await db.Database.MigrateAsync();
    }

    public Task DisposeAsync() => container.DisposeAsync().AsTask();

    // A fresh DbContext, like each request in the app gets its own
    public AppDbContext NyDb() =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(container.GetConnectionString()).Options);

    public async Task TømAsync()
    {
        await using var db = NyDb();
        await db.Database.ExecuteSqlRawAsync("""
            DO $$ DECLARE t text; BEGIN
              SELECT string_agg(format('%I', tablename), ', ') INTO t
              FROM pg_tables WHERE schemaname = 'public' AND tablename <> '__EFMigrationsHistory';
              EXECUTE 'TRUNCATE ' || t || ' CASCADE';
            END $$;
            """);
    }
}

[CollectionDefinition(Navn)]
public class PostgresCollection : ICollectionFixture<PostgresFixture>
{
    public const string Navn = "Postgres";
}
