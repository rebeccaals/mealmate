using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Mealmate.Api.Migrations
{
    /// <inheritdoc />
    public partial class OppskriftBilder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "OppskriftBilder",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OppskriftId = table.Column<Guid>(type: "uuid", nullable: false),
                    Rekkefølge = table.Column<int>(type: "integer", nullable: false),
                    Innholdstype = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Data = table.Column<byte[]>(type: "bytea", nullable: false),
                    Opprettet = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OppskriftBilder", x => x.Id);
                    table.ForeignKey(
                        name: "FK_OppskriftBilder_Oppskrifter_OppskriftId",
                        column: x => x.OppskriftId,
                        principalTable: "Oppskrifter",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_OppskriftBilder_OppskriftId",
                table: "OppskriftBilder",
                column: "OppskriftId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "OppskriftBilder");
        }
    }
}
