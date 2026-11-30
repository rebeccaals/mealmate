using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Mealmate.Api.Migrations
{
    /// <inheritdoc />
    public partial class KategoriFarge : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Farge",
                table: "Kategorier",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Grønnteal");

            // Give existing kategorier a colour. The five default kategorier get the colours chosen in
            // the redesign (step 11); any others get the remaining colours in palette order, alphabetically.
            // With more kategorier than colours, the rest share Grønnteal (they can be changed in the app).
            migrationBuilder.Sql(
                """
                UPDATE "Kategorier" SET "Farge" = CASE lower(trim("Navn"))
                    WHEN 'hverdagsmiddag' THEN 'Grønnteal'
                    WHEN 'vegetar' THEN 'Blåteal'
                    WHEN 'rask' THEN 'Rosa'
                    WHEN 'helg' THEN 'Blå'
                    WHEN 'frokost' THEN 'Smørgul'
                    ELSE '' END;

                WITH ledige AS (
                    SELECT f, ROW_NUMBER() OVER (ORDER BY ord) AS nr
                    FROM unnest(ARRAY['Grønnteal', 'Blåteal', 'Rosa', 'Blå', 'Smørgul', 'Lilla', 'Sjøglass', 'Lavendel']) WITH ORDINALITY AS p(f, ord)
                    WHERE f NOT IN (SELECT "Farge" FROM "Kategorier")
                ),
                uten AS (
                    SELECT "Id", ROW_NUMBER() OVER (ORDER BY "Navn") AS nr FROM "Kategorier" WHERE "Farge" = ''
                )
                UPDATE "Kategorier" AS k
                SET "Farge" = COALESCE((SELECT f FROM ledige WHERE ledige.nr = uten.nr), 'Grønnteal')
                FROM uten
                WHERE k."Id" = uten."Id";
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Farge",
                table: "Kategorier");
        }
    }
}
