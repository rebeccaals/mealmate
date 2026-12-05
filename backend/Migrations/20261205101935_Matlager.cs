using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Mealmate.Api.Migrations
{
    /// <inheritdoc />
    public partial class Matlager : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Lagervarer",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ButikkvareId = table.Column<Guid>(type: "uuid", nullable: false),
                    Oppbevaring = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Mengde = table.Column<decimal>(type: "numeric", nullable: true),
                    Enhet = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    LagtInn = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    BestFør = table.Column<DateOnly>(type: "date", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Lagervarer", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Lagervarer_Butikkvarer_ButikkvareId",
                        column: x => x.ButikkvareId,
                        principalTable: "Butikkvarer",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Lagervarer_ButikkvareId",
                table: "Lagervarer",
                column: "ButikkvareId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Lagervarer");
        }
    }
}
