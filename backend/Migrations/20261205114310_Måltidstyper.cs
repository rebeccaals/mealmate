using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Mealmate.Api.Migrations
{
    /// <inheritdoc />
    public partial class Måltidstyper : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string[]>(
                name: "Måltidstyper",
                table: "Oppskrifter",
                type: "text[]",
                nullable: false,
                defaultValue: new string[0]);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Måltidstyper",
                table: "Oppskrifter");
        }
    }
}
