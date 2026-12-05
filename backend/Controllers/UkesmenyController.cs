using Mealmate.Api.Data;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Controllers;

[ApiController]
[Route("api/ukesmeny")]
[Authorize]
public class UkesmenyController(AppDbContext db, HandlelisteService handleliste) : ControllerBase
{
    private const string UgyldigUkestart = "ukestart må være en mandag på formatet YYYY-MM-DD.";

    [HttpGet]
    public async Task<IActionResult> GetUkesmeny([FromQuery] string ukestart)
    {
        if (!TryParseUkestart(ukestart, out var dato))
            return BadRequest(UgyldigUkestart);

        var ukesmeny = await db.Ukesmenyer
            .Include(u => u.Måltider).ThenInclude(m => m.Oppskrifter)
            .Include(u => u.Måltider).ThenInclude(m => m.MåltidOppskrifter)
            .Include(u => u.Måltider).ThenInclude(m => m.Kategorier)
            .FirstOrDefaultAsync(u => u.Ukestart == dato);

        var måltider = ukesmeny?.Måltider.Select(ToDto).ToList() ?? [];
        return Ok(new UkesmenyDto(ukestart, måltider));
    }

    // Upsert: sets the whole måltid for one dag + måltidstype.
    // A måltid with no oppskrifter and no notat is removed (returns 204).
    [HttpPut("{ukestart}/maltider/{dag}/{maltidstype}")]
    public async Task<IActionResult> SaveMåltid(
        string ukestart,
        DayOfWeek dag,
        [FromRoute(Name = "maltidstype")] Måltidstype måltidstype,
        [FromBody] SaveMåltidRequest request)
    {
        if (!TryParseUkestart(ukestart, out var dato))
            return BadRequest(UgyldigUkestart);

        var oppskriftIder = request.OppskriftIder.Distinct().ToList();
        var oppskrifter = await db.Oppskrifter
            .Where(o => oppskriftIder.Contains(o.Id))
            .ToListAsync();
        if (oppskrifter.Count != oppskriftIder.Count)
            return BadRequest("Én eller flere oppskrifter finnes ikke.");

        var notat = string.IsNullOrWhiteSpace(request.Notat) ? null : request.Notat.Trim();

        var ukesmeny = await db.Ukesmenyer
            .Include(u => u.Måltider).ThenInclude(m => m.Oppskrifter)
            .Include(u => u.Måltider).ThenInclude(m => m.MåltidOppskrifter)
            .Include(u => u.Måltider).ThenInclude(m => m.Kategorier)
            .FirstOrDefaultAsync(u => u.Ukestart == dato);

        var måltid = ukesmeny?.Måltider
            .FirstOrDefault(m => m.Dag == dag && m.Måltidstype == måltidstype);

        if (oppskrifter.Count == 0 && notat is null)
        {
            if (måltid is not null)
            {
                // Its kilder go with it (cascade); varer left with nothing are removed
                db.Måltider.Remove(måltid);
                await db.SaveChangesAsync();
                await handleliste.RyddTommeVarerAsync();
            }
            return NoContent();
        }

        if (ukesmeny is null)
        {
            ukesmeny = new Ukesmeny { Ukestart = dato };
            db.Ukesmenyer.Add(ukesmeny);
        }

        if (måltid is null)
        {
            måltid = new Måltid { Dag = dag, Måltidstype = måltidstype, Ukesmeny = ukesmeny };
            db.Måltider.Add(måltid);
        }

        måltid.Porsjoner = request.Porsjoner;
        måltid.Notat = notat;
        måltid.Oppskrifter = oppskrifter;
        // EF makes the links for new oppskrifter; then set the antall on those with a stykk
        db.ChangeTracker.DetectChanges();
        foreach (var o in oppskrifter)
        {
            var link = måltid.MåltidOppskrifter.Single(x => x.OppskriftId == o.Id);
            if (o.Stykk is null)
                link.Antall = null;
            else if (request.Antall?.TryGetValue(o.Id, out var antall) == true)
                link.Antall = antall;
        }
        if (request.KategoriIder is { } kategoriIder)
            måltid.Kategorier = await db.Kategorier.Where(k => kategoriIder.Contains(k.Id)).ToListAsync();

        await db.SaveChangesAsync();

        // If the måltid is in the handleliste, the list follows the change (ADR-006)
        await handleliste.SynkMåltiderAsync([måltid.Id]);

        return Ok(ToDto(måltid));
    }

    // "Rediger" → "Fjern valgte": several måltider in one week at once. Ids from another week, or that
    // no longer exist, are ignored. Like emptying one måltid: its kilder in the handleliste go with it
    // (cascade) and varer left with nothing are removed.
    [HttpPost("{ukestart}/maltider/fjern")]
    public async Task<IActionResult> FjernMåltider(string ukestart, [FromBody] FjernMåltiderRequest request)
    {
        if (!TryParseUkestart(ukestart, out var dato))
            return BadRequest(UgyldigUkestart);

        var måltider = await db.Måltider
            .Where(m => request.MåltidIder.Contains(m.Id) && m.Ukesmeny.Ukestart == dato)
            .ToListAsync();
        if (måltider.Count == 0)
            return NoContent();

        db.Måltider.RemoveRange(måltider);
        await db.SaveChangesAsync();
        await handleliste.RyddTommeVarerAsync();
        return NoContent();
    }

    private static MåltidDto ToDto(Måltid m) => new(
        m.Id,
        m.Dag,
        m.Måltidstype,
        m.Porsjoner,
        m.Notat,
        m.IHandlelisten,
        m.Oppskrifter
            .OrderBy(o => o.Tittel)
            .Select(o => new MåltidOppskriftDto(o.Id, o.Tittel, o.Porsjoner, o.Stykk, AntallI(m, o)))
            .ToList(),
        // In the order of the kategori list (by name), so the colour doesn't depend on the order they were picked
        m.Kategorier
            .OrderBy(k => k.Navn)
            .Select(k => new KategoriDto(k.Id, k.Navn, k.Farge))
            .ToList());

    // How many of its stykk the måltid gets ("2 brød"), or null for an oppskrift in porsjoner
    private static int? AntallI(Måltid m, Oppskrift o) =>
        o.Stykk is null ? null : m.MåltidOppskrifter.FirstOrDefault(x => x.OppskriftId == o.Id)?.Antall ?? o.Porsjoner;

    private static bool TryParseUkestart(string ukestart, out DateOnly dato) =>
        DateOnly.TryParse(ukestart, out dato) && dato.DayOfWeek == DayOfWeek.Monday;
}
