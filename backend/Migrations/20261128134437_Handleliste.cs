using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Mealmate.Api.Migrations
{
    /// <inheritdoc />
    public partial class Handleliste : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IHandlelisten",
                table: "Måltider",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "AvdelingPosisjoner",
                columns: table => new
                {
                    Avdeling = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    Posisjon = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AvdelingPosisjoner", x => x.Avdeling);
                });

            migrationBuilder.CreateTable(
                name: "Varer",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ButikkvareId = table.Column<Guid>(type: "uuid", nullable: false),
                    Opprettet = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Avkrysset = table.Column<bool>(type: "boolean", nullable: false),
                    KjøptMengde = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    AvkryssetAvId = table.Column<string>(type: "text", nullable: true),
                    AvkryssetTidspunkt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Varer", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Varer_AspNetUsers_AvkryssetAvId",
                        column: x => x.AvkryssetAvId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Varer_Butikkvarer_ButikkvareId",
                        column: x => x.ButikkvareId,
                        principalTable: "Butikkvarer",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Kilder",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    VareId = table.Column<Guid>(type: "uuid", nullable: false),
                    Type = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    MåltidId = table.Column<Guid>(type: "uuid", nullable: true),
                    OppskriftId = table.Column<Guid>(type: "uuid", nullable: true),
                    Mengde = table.Column<decimal>(type: "numeric", nullable: true),
                    Enhet = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    LagtTilAvId = table.Column<string>(type: "text", nullable: true),
                    Opprettet = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Kilder", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Kilder_AspNetUsers_LagtTilAvId",
                        column: x => x.LagtTilAvId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Kilder_Måltider_MåltidId",
                        column: x => x.MåltidId,
                        principalTable: "Måltider",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Kilder_Oppskrifter_OppskriftId",
                        column: x => x.OppskriftId,
                        principalTable: "Oppskrifter",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                    table.ForeignKey(
                        name: "FK_Kilder_Varer_VareId",
                        column: x => x.VareId,
                        principalTable: "Varer",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Kilder_LagtTilAvId",
                table: "Kilder",
                column: "LagtTilAvId");

            migrationBuilder.CreateIndex(
                name: "IX_Kilder_MåltidId",
                table: "Kilder",
                column: "MåltidId");

            migrationBuilder.CreateIndex(
                name: "IX_Kilder_OppskriftId",
                table: "Kilder",
                column: "OppskriftId");

            migrationBuilder.CreateIndex(
                name: "IX_Kilder_VareId",
                table: "Kilder",
                column: "VareId");

            migrationBuilder.CreateIndex(
                name: "IX_Varer_AvkryssetAvId",
                table: "Varer",
                column: "AvkryssetAvId");

            migrationBuilder.CreateIndex(
                name: "IX_Varer_ButikkvareId",
                table: "Varer",
                column: "ButikkvareId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AvdelingPosisjoner");

            migrationBuilder.DropTable(
                name: "Kilder");

            migrationBuilder.DropTable(
                name: "Varer");

            migrationBuilder.DropColumn(
                name: "IHandlelisten",
                table: "Måltider");
        }
    }
}
