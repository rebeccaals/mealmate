using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Mealmate.Api.Migrations
{
    /// <inheritdoc />
    public partial class KategorierPåMåltider : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "KategoriMåltid",
                columns: table => new
                {
                    KategorierId = table.Column<Guid>(type: "uuid", nullable: false),
                    MåltiderId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KategoriMåltid", x => new { x.KategorierId, x.MåltiderId });
                    table.ForeignKey(
                        name: "FK_KategoriMåltid_Kategorier_KategorierId",
                        column: x => x.KategorierId,
                        principalTable: "Kategorier",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_KategoriMåltid_Måltider_MåltiderId",
                        column: x => x.MåltiderId,
                        principalTable: "Måltider",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_KategoriMåltid_MåltiderId",
                table: "KategoriMåltid",
                column: "MåltiderId");

            // Edited by hand: each måltid gets the kategorier its oppskrifter had, so the ukesmeny keeps
            // its colours. Copied before the old table is dropped
            migrationBuilder.Sql("""
                INSERT INTO "KategoriMåltid" ("KategorierId", "MåltiderId")
                SELECT DISTINCT ko."KategorierId", mo."MåltidId"
                FROM "MåltidOppskrift" mo
                JOIN "KategoriOppskrift" ko ON ko."OppskrifterId" = mo."OppskriftId";
                """);

            migrationBuilder.DropTable(
                name: "KategoriOppskrift");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "KategoriMåltid");

            migrationBuilder.CreateTable(
                name: "KategoriOppskrift",
                columns: table => new
                {
                    KategorierId = table.Column<Guid>(type: "uuid", nullable: false),
                    OppskrifterId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_KategoriOppskrift", x => new { x.KategorierId, x.OppskrifterId });
                    table.ForeignKey(
                        name: "FK_KategoriOppskrift_Kategorier_KategorierId",
                        column: x => x.KategorierId,
                        principalTable: "Kategorier",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_KategoriOppskrift_Oppskrifter_OppskrifterId",
                        column: x => x.OppskrifterId,
                        principalTable: "Oppskrifter",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_KategoriOppskrift_OppskrifterId",
                table: "KategoriOppskrift",
                column: "OppskrifterId");
        }
    }
}
