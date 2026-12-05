using System.Security.Claims;
using Mealmate.Api.Data;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Controllers;

// The one shared handleliste (ADR-006). Every change returns the whole list, so the client can
// just replace what it has.
[ApiController]
[Route("api/handleliste")]
[Authorize]
public class HandlelisteController(AppDbContext db, HandlelisteService handleliste) : ControllerBase
{
    private string UserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet]
    public async Task<IActionResult> GetHandleliste() => Ok(await HentAsync());

    // Adds måltider (from the ukesmeny: a whole week, some days or one måltid). Måltider already in
    // the list are skipped; måltider without oppskrifter add nothing but are marked as added.
    [HttpPost("maltider")]
    public async Task<IActionResult> LeggTilMåltider([FromBody] LeggTilMåltiderRequest request)
    {
        await handleliste.LeggTilMåltiderAsync(request.MåltidIder);
        return Ok(await HentAsync());
    }

    // Adds måltider again even if they're marked as added ("Legg til på nytt" in the ukesmeny)
    [HttpPost("maltider/pa-nytt")]
    public async Task<IActionResult> LeggTilMåltiderPåNytt([FromBody] LeggTilMåltiderRequest request)
    {
        await handleliste.LeggTilMåltiderPåNyttAsync(request.MåltidIder);
        return Ok(await HentAsync());
    }

    [HttpDelete("maltider/{måltidId:guid}")]
    public async Task<IActionResult> FjernMåltid(Guid måltidId)
    {
        await handleliste.FjernMåltidAsync(måltidId);
        return Ok(await HentAsync());
    }

    [HttpPost("oppskrift")]
    public async Task<IActionResult> LeggTilOppskrift([FromBody] LeggTilOppskriftRequest request)
    {
        var oppskrift = await db.Oppskrifter
            .Include(o => o.Ingredienser)
            .FirstOrDefaultAsync(o => o.Id == request.OppskriftId);
        if (oppskrift is null)
            return NotFound("Fant ikke oppskriften.");

        await handleliste.LeggTilOppskriftAsync(oppskrift, request.Porsjoner, UserId);
        return Ok(await HentAsync());
    }

    [HttpPost("varer")]
    public async Task<IActionResult> LeggTilVare([FromBody] LeggTilVareRequest request)
    {
        var navn = ButikkvareNavn.Pent(request.ButikkvareNavn);
        var normalisert = ButikkvareNavn.Normalisert(navn);
        var butikkvare = await db.Butikkvarer.FirstOrDefaultAsync(b => b.Navn.ToLower() == normalisert);
        if (butikkvare is null)
        {
            butikkvare = new Butikkvare { Navn = navn, Avdeling = request.Avdeling ?? Avdeling.Annet };
            db.Butikkvarer.Add(butikkvare);
            await db.SaveChangesAsync();
        }

        await handleliste.LeggTilManueltAsync(butikkvare.Id, request.Mengde, request.Enhet, UserId);
        return Ok(await HentAsync());
    }

    [HttpPatch("varer/{id:guid}")]
    public async Task<IActionResult> KryssAv(Guid id, [FromBody] KryssAvRequest request)
    {
        var vare = await db.Varer.FindAsync(id);
        if (vare is null)
            return NotFound();

        vare.Avkrysset = request.Avkrysset;
        // Bought after all: no longer ikke funnet
        if (request.Avkrysset) vare.IkkeFunnet = false;
        vare.KjøptMengde = request.Avkrysset ? request.KjøptMengde : null;
        vare.AvkryssetAvId = request.Avkrysset ? UserId : null;
        vare.AvkryssetTidspunkt = request.Avkrysset ? DateTime.UtcNow : null;
        await db.SaveChangesAsync();

        // Unchecking a vare nothing needs any more (its måltid was removed) takes it off the list
        if (!request.Avkrysset)
            await handleliste.RyddTommeVarerAsync();

        return Ok(await HentAsync());
    }

    [HttpPut("varer/{id:guid}/ikke-funnet")]
    public async Task<IActionResult> SettIkkeFunnet(Guid id, [FromBody] IkkeFunnetRequest request)
    {
        if (!await handleliste.SettIkkeFunnetAsync(id, request.IkkeFunnet))
            return NotFound();
        return Ok(await HentAsync());
    }

    // Removes a vare and all its kilder. If it came from a måltid that changes later, it comes back.
    [HttpDelete("varer/{id:guid}")]
    public async Task<IActionResult> FjernVare(Guid id)
    {
        await db.Varer.Where(v => v.Id == id).ExecuteDeleteAsync();
        return Ok(await HentAsync());
    }

    [HttpPut("varer/{id:guid}/har-hjemme")]
    public async Task<IActionResult> SettHarHjemme(Guid id, [FromBody] HarHjemmeRequest request)
    {
        if (!await handleliste.SettHarHjemmeAsync(id, request.Mengder.Select(m => (m.Mengde, m.Enhet))))
            return NotFound();
        return Ok(await HentAsync());
    }

    // "Fjern handlede" after shopping: avkryssede varer and the ones in "Har hjemme"
    [HttpPost("fjern-avkryssede")]
    public async Task<IActionResult> FjernAvkryssede([FromBody] FjernHandledeRequest request)
    {
        await handleliste.FjernHandledeAsync(request.HjemmeIder);
        return Ok(await HentAsync());
    }

    [HttpPut("avdelingsrekkefolge")]
    public async Task<IActionResult> SetAvdelingsrekkefølge([FromBody] List<Avdeling> rekkefølge)
    {
        if (rekkefølge.Distinct().Count() != rekkefølge.Count || rekkefølge.Count != Enum.GetValues<Avdeling>().Length)
            return BadRequest("Rekkefølgen må inneholde hver avdeling nøyaktig én gang.");

        await db.AvdelingPosisjoner.ExecuteDeleteAsync();
        db.AvdelingPosisjoner.AddRange(rekkefølge.Select((a, i) => new AvdelingPosisjon { Avdeling = a, Posisjon = i }));
        await db.SaveChangesAsync();

        return Ok(await HentAsync());
    }

    // A måltid kilde is summed over all the måltid's oppskrifter, so it has no single oppskrift.
    // Name the ones in the måltid that use this butikkvare instead, e.g. "Kyllinggryte, Ris".
    private static string? OppskrifterIMåltidet(Kilde kilde, Guid butikkvareId)
    {
        if (kilde.Måltid is null) return null;
        var titler = kilde.Måltid.Oppskrifter
            .Where(o => o.Ingredienser.Any(i => i.ButikkvareId == butikkvareId))
            .Select(o => o.Tittel)
            .ToList();
        return titler.Count > 0 ? string.Join(", ", titler) : null;
    }

    private async Task<HandlelisteDto> HentAsync()
    {
        var lagret = await db.AvdelingPosisjoner.OrderBy(a => a.Posisjon).Select(a => a.Avdeling).ToListAsync();
        // Default: the order of the enum. Avdelinger added later go last.
        var rekkefølge = lagret.Concat(Enum.GetValues<Avdeling>().Except(lagret)).ToList();

        var varer = await db.Varer
            .AsNoTracking()
            .Include(v => v.Butikkvare)
            .Include(v => v.AvkryssetAv)
            .Include(v => v.Kilder).ThenInclude(k => k.Måltid!).ThenInclude(m => m.Ukesmeny)
            // To name the oppskrift(er) behind a måltid kilde ("Kyllinggryte (man)")
            .Include(v => v.Kilder).ThenInclude(k => k.Måltid!).ThenInclude(m => m.Oppskrifter).ThenInclude(o => o.Ingredienser)
            .Include(v => v.Kilder).ThenInclude(k => k.Oppskrift)
            .Include(v => v.Kilder).ThenInclude(k => k.LagtTilAv)
            .Include(v => v.HarHjemme)
            .AsSplitQuery()
            .OrderBy(v => v.Butikkvare.Navn)
            .ToListAsync();

        return new HandlelisteDto(rekkefølge, varer.Select(v => new VareDto(
            v.Id,
            v.ButikkvareId,
            v.Butikkvare.Navn,
            v.Butikkvare.Avdeling,
            v.Avkrysset,
            v.IkkeFunnet,
            v.KjøptMengde,
            v.AvkryssetAv?.DisplayName,
            v.Kilder
                .OrderBy(k => k.Opprettet)
                .Select(k => new KildeDto(
                    k.Id,
                    k.Type,
                    k.Mengde,
                    k.Enhet,
                    k.MåltidId,
                    k.Måltid?.Ukesmeny.Ukestart.ToString("yyyy-MM-dd"),
                    k.Måltid?.Dag,
                    k.Måltid?.Måltidstype,
                    k.OppskriftId,
                    k.Oppskrift?.Tittel ?? OppskrifterIMåltidet(k, v.ButikkvareId),
                    k.LagtTilAv?.DisplayName))
                .ToList(),
            v.HarHjemme.Select(h => new MengdeDto(h.Mengde, h.Enhet)).ToList())).ToList());
    }
}
