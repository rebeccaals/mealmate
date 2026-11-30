using Mealmate.Api.Data;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Controllers;

[ApiController]
[Route("api/kategorier")]
[Authorize]
public class KategorierController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetKategorier()
    {
        var kategorier = await db.Kategorier
            .OrderBy(k => k.Navn)
            .Select(k => new KategoriListeDto(k.Id, k.Navn, k.Farge, k.Oppskrifter.Count))
            .ToListAsync();

        return Ok(kategorier);
    }

    [HttpPost]
    public async Task<IActionResult> CreateKategori([FromBody] KategoriRequest request)
    {
        var brukte = await db.Kategorier.Select(k => k.Farge).ToListAsync();
        if (brukte.Count >= Kategori.MaksAntall)
            return Conflict($"Det kan være maks {Kategori.MaksAntall} kategorier. Slett en for å lage en ny.");

        KategoriFarge farge;
        if (request.Farge is { } valgt)
        {
            if (brukte.Contains(valgt))
                return Conflict("Fargen brukes allerede av en annen kategori.");
            farge = valgt;
        }
        else if (KategoriFarger.FørsteLedige(brukte) is { } ledig)
        {
            farge = ledig;
        }
        else
        {
            return Conflict("Alle fargene er i bruk. Slett en kategori for å lage en ny.");
        }

        var kategori = new Kategori { Navn = request.Navn.Trim(), Farge = farge };
        db.Kategorier.Add(kategori);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetKategorier), new KategoriListeDto(kategori.Id, kategori.Navn, kategori.Farge, 0));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateKategori(Guid id, [FromBody] KategoriRequest request)
    {
        var kategori = await db.Kategorier.FindAsync(id);
        if (kategori is null)
            return NotFound();

        if (request.Farge is { } farge && farge != kategori.Farge)
        {
            if (await db.Kategorier.AnyAsync(k => k.Id != id && k.Farge == farge))
                return Conflict("Fargen brukes allerede av en annen kategori.");
            kategori.Farge = farge;
        }

        kategori.Navn = request.Navn.Trim();
        await db.SaveChangesAsync();

        var antall = await db.Oppskrifter.CountAsync(o => o.Kategorier.Any(k => k.Id == id));
        return Ok(new KategoriListeDto(kategori.Id, kategori.Navn, kategori.Farge, antall));
    }

    // Deleting a kategori in use only removes the label from those oppskrifter — the oppskrifter
    // themselves are kept. The frontend asks for confirmation first, showing how many are affected.
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteKategori(Guid id)
    {
        var kategori = await db.Kategorier
            .Include(k => k.Oppskrifter)
            .FirstOrDefaultAsync(k => k.Id == id);

        if (kategori is null)
            return NotFound();

        kategori.Oppskrifter.Clear();
        db.Kategorier.Remove(kategori);
        await db.SaveChangesAsync();

        return NoContent();
    }
}
