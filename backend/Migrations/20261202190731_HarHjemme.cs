using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Mealmate.Api.Migrations
{
    /// <inheritdoc />
    public partial class HarHjemme : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "HjemmeMengder",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    VareId = table.Column<Guid>(type: "uuid", nullable: false),
                    Mengde = table.Column<decimal>(type: "numeric", nullable: true),
                    Enhet = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_HjemmeMengder", x => x.Id);
                    table.ForeignKey(
                        name: "FK_HjemmeMengder_Varer_VareId",
                        column: x => x.VareId,
                        principalTable: "Varer",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_HjemmeMengder_VareId",
                table: "HjemmeMengder",
                column: "VareId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "HjemmeMengder");
        }
    }
}
