using System.Security.Claims;
using Mealmate.Api.Data;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Controllers;

[ApiController]
[Route("api/oppskrifter")]
[Authorize]
public class OppskrifterController(AppDbContext db, HandlelisteService handleliste) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetOppskrifter()
    {
        var oppskrifter = await db.Oppskrifter
            .Include(o => o.Kategorier)
            .OrderByDescending(o => o.Opprettet)
            .Select(o => new OppskriftListDto(
                o.Id,
                o.Tittel,
                o.Beskrivelse,
                o.Porsjoner,
                o.ForberedelsestidMinutter,
                o.TilberedningstidMinutter,
                o.Kategorier.Select(k => new KategoriDto(k.Id, k.Navn, k.Farge)).ToList(),
                o.Måltidstyper,
                o.Laget,
                o.Bilder.OrderBy(b => b.Rekkefølge).Select(b => (Guid?)b.Id).FirstOrDefault()))
            .ToListAsync();

        return Ok(oppskrifter);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetOppskrift(Guid id)
    {
        var oppskrift = await db.Oppskrifter
            .Include(o => o.Ingredienser).ThenInclude(i => i.Butikkvare)
            .Include(o => o.Kategorier)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (oppskrift is null)
            return NotFound();

        return Ok(ToDetailDto(oppskrift, await BildeIder(id)));
    }

    [HttpPost]
    public async Task<IActionResult> CreateOppskrift([FromBody] OppskriftRequest request)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier)!;
        var kategorier = await db.Kategorier
            .Where(k => request.KategoriIder.Contains(k.Id))
            .ToListAsync();

        var oppskrift = new Oppskrift
        {
            Tittel = request.Tittel.Trim(),
            Beskrivelse = request.Beskrivelse?.Trim(),
            Porsjoner = request.Porsjoner,
            ForberedelsestidMinutter = request.ForberedelsestidMinutter,
            TilberedningstidMinutter = request.TilberedningstidMinutter,
            Steg = request.Steg,
            OpprettetAvId = userId,
            Ingredienser = await ToIngredienser(request.Ingredienser),
            Kategorier = kategorier,
            Måltidstyper = Måltidstyper(request),
        };

        db.Oppskrifter.Add(oppskrift);
        await db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetOppskrift), new { id = oppskrift.Id }, ToDetailDto(oppskrift, []));
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> UpdateOppskrift(Guid id, [FromBody] OppskriftRequest request)
    {
        var oppskrift = await db.Oppskrifter
            .Include(o => o.Ingredienser)
            .Include(o => o.Kategorier)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (oppskrift is null)
            return NotFound();

        var kategorier = await db.Kategorier
            .Where(k => request.KategoriIder.Contains(k.Id))
            .ToListAsync();

        oppskrift.Tittel = request.Tittel.Trim();
        oppskrift.Beskrivelse = request.Beskrivelse?.Trim();
        oppskrift.Porsjoner = request.Porsjoner;
        oppskrift.ForberedelsestidMinutter = request.ForberedelsestidMinutter;
        oppskrift.TilberedningstidMinutter = request.TilberedningstidMinutter;
        oppskrift.Steg = request.Steg;
        oppskrift.Kategorier = kategorier;
        oppskrift.Måltidstyper = Måltidstyper(request);

        db.Ingredienser.RemoveRange(oppskrift.Ingredienser);
        oppskrift.Ingredienser = await ToIngredienser(request.Ingredienser);

        await db.SaveChangesAsync();

        // Måltider in the handleliste that use this oppskrift need their varer recalculated
        await handleliste.SynkMåltiderAsync(await MåltiderIHandlelistenMed(id));

        return Ok(ToDetailDto(oppskrift, await BildeIder(id)));
    }

    // Laget / aldri laget før, for one or several oppskrifter. Ids that don't exist are ignored
    [HttpPost("laget")]
    public async Task<IActionResult> SettLaget([FromBody] LagetRequest request)
    {
        await db.Oppskrifter
            .Where(o => request.OppskriftIder.Contains(o.Id))
            .ExecuteUpdateAsync(s => s.SetProperty(o => o.Laget, request.Laget));
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteOppskrift(Guid id)
    {
        var oppskrift = await db.Oppskrifter.FindAsync(id);
        if (oppskrift is null)
            return NotFound();

        var påvirkedeMåltider = await MåltiderIHandlelistenMed(id);

        db.Oppskrifter.Remove(oppskrift);
        await db.SaveChangesAsync();

        // The oppskrift is removed from any måltider; måltider left with nothing in them are cleaned up
        await db.Måltider
            .Where(m => m.Notat == null && !m.Oppskrifter.Any())
            .ExecuteDeleteAsync();

        // The remaining måltider lost this oppskrift's varer; deleted måltider took their kilder with them
        await handleliste.SynkMåltiderAsync(påvirkedeMåltider);
        await handleliste.RyddTommeVarerAsync();

        return NoContent();
    }

    // Each once, in the fixed order (Frokost → Snack)
    private static List<Måltidstype> Måltidstyper(OppskriftRequest request) =>
        (request.Måltidstyper ?? []).Distinct().Order().ToList();

    private Task<List<Guid>> MåltiderIHandlelistenMed(Guid oppskriftId) =>
        db.Måltider
            .Where(m => m.IHandlelisten && m.Oppskrifter.Any(o => o.Id == oppskriftId))
            .Select(m => m.Id)
            .ToListAsync();

    // Looks up each butikkvare by name (ignoring case) and creates the ones that don't exist yet.
    // The new butikkvarer are tracked by the DbContext and saved together with the oppskrift.
    private async Task<List<Ingrediens>> ToIngredienser(List<IngrediensRequestItem> items)
    {
        var normaliserte = items.Select(i => ButikkvareNavn.Normalisert(i.ButikkvareNavn)).Distinct().ToList();
        var butikkvarer = (await db.Butikkvarer
                .Where(b => normaliserte.Contains(b.Navn.ToLower()))
                .ToListAsync())
            .ToDictionary(b => b.Navn.ToLowerInvariant());

        return items.Select((item, index) =>
        {
            var nøkkel = ButikkvareNavn.Normalisert(item.ButikkvareNavn);
            if (!butikkvarer.TryGetValue(nøkkel, out var butikkvare))
            {
                butikkvare = new Butikkvare
                {
                    Navn = ButikkvareNavn.Pent(item.ButikkvareNavn),
                    Avdeling = item.Avdeling ?? Avdeling.Annet,
                };
                db.Butikkvarer.Add(butikkvare);
                butikkvarer[nøkkel] = butikkvare;
            }

            return new Ingrediens
            {
                Rekkefølge = index,
                Butikkvare = butikkvare,
                Mengde = item.Mengde,
                Enhet = item.Enhet,
                Merknad = string.IsNullOrWhiteSpace(item.Merknad) ? null : item.Merknad.Trim(),
            };
        }).ToList();
    }

    // Only the ids: the photos themselves are fetched one by one from BilderController
    private Task<List<Guid>> BildeIder(Guid oppskriftId) =>
        db.OppskriftBilder
            .Where(b => b.OppskriftId == oppskriftId)
            .OrderBy(b => b.Rekkefølge)
            .Select(b => b.Id)
            .ToListAsync();

    private static OppskriftDetailDto ToDetailDto(Oppskrift oppskrift, List<Guid> bilder) => new(
        oppskrift.Id,
        oppskrift.Tittel,
        oppskrift.Beskrivelse,
        oppskrift.Porsjoner,
        oppskrift.ForberedelsestidMinutter,
        oppskrift.TilberedningstidMinutter,
        oppskrift.Steg,
        oppskrift.Ingredienser
            .OrderBy(i => i.Rekkefølge)
            .Select(i => new IngrediensDto(i.Id, i.ButikkvareId, i.Butikkvare.Navn, i.Butikkvare.Avdeling, i.Mengde, i.Enhet, i.Merknad))
            .ToList(),
        oppskrift.Kategorier.Select(k => new KategoriDto(k.Id, k.Navn, k.Farge)).ToList(),
        oppskrift.Måltidstyper,
        oppskrift.Laget,
        bilder);
}
