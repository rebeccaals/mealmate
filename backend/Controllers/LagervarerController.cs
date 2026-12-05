using Mealmate.Api.Data;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Controllers;

// The household's one shared matlager. Like the handleliste, every change returns the whole list.
[ApiController]
[Route("api/lagervarer")]
[Authorize]
public class LagervarerController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetLagervarer() => Ok(await HentAsync());

    [HttpPost]
    public async Task<IActionResult> LeggInn([FromBody] LeggInnLagervareRequest request)
    {
        var navn = ButikkvareNavn.Pent(request.ButikkvareNavn);
        var normalisert = ButikkvareNavn.Normalisert(navn);
        var butikkvare = await db.Butikkvarer.FirstOrDefaultAsync(b => b.Navn.ToLower() == normalisert);
        if (butikkvare is null)
        {
            butikkvare = new Butikkvare { Navn = navn, Avdeling = request.Avdeling ?? Avdeling.Annet };
            db.Butikkvarer.Add(butikkvare);
        }

        db.Lagervarer.Add(new Lagervare
        {
            Butikkvare = butikkvare,
            Oppbevaring = request.Oppbevaring,
            Mengde = request.Mengde,
            Enhet = request.Enhet,
            BestFør = request.BestFør,
        });
        await db.SaveChangesAsync();
        return Ok(await HentAsync());
    }

    // "Legg i matlageret?" after "Fjern handlede": one new lagervare each. Butikkvarer that no longer
    // exist (deleted meanwhile) are skipped.
    [HttpPost("fra-handlelisten")]
    public async Task<IActionResult> LeggInnFraHandlelisten([FromBody] LeggInnFraHandlelistenRequest request)
    {
        var ider = request.Lagervarer.Select(l => l.ButikkvareId).ToList();
        var finnes = await db.Butikkvarer.Where(b => ider.Contains(b.Id)).Select(b => b.Id).ToListAsync();

        db.Lagervarer.AddRange(request.Lagervarer
            .Where(l => finnes.Contains(l.ButikkvareId))
            .Select(l => new Lagervare
            {
                ButikkvareId = l.ButikkvareId,
                Oppbevaring = l.Oppbevaring,
                Mengde = l.Mengde,
                Enhet = l.Enhet,
            }));
        await db.SaveChangesAsync();
        return Ok(await HentAsync());
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Endre(Guid id, [FromBody] EndreLagervareRequest request)
    {
        var lagervare = await db.Lagervarer.FindAsync(id);
        if (lagervare is null)
            return NotFound();

        lagervare.Oppbevaring = request.Oppbevaring;
        lagervare.Mengde = request.Mengde;
        lagervare.Enhet = request.Enhet;
        lagervare.BestFør = request.BestFør;
        await db.SaveChangesAsync();
        return Ok(await HentAsync());
    }

    // "Vi har laget dette": removes what was used up and sets what's left of the rest, in one go.
    // Only the amount changes (the enhet stays), and only on lagervarer that have an enhet.
    [HttpPost("brukt")]
    public async Task<IActionResult> Bruk([FromBody] BrukLagervarerRequest request)
    {
        await using var transaksjon = await db.Database.BeginTransactionAsync();
        if (request.BruktOpp.Count > 0)
            await db.Lagervarer.Where(l => request.BruktOpp.Contains(l.Id)).ExecuteDeleteAsync();

        var igjen = request.Igjen.ToDictionary(i => i.Id, i => i.Mengde);
        var ider = igjen.Keys.ToList();
        foreach (var lagervare in await db.Lagervarer.Where(l => ider.Contains(l.Id) && l.Enhet != null).ToListAsync())
            lagervare.Mengde = igjen[lagervare.Id];
        await db.SaveChangesAsync();
        await transaksjon.CommitAsync();
        return Ok(await HentAsync());
    }

    // "Brukt opp" or a mistake: the lagervare goes
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Fjern(Guid id)
    {
        await db.Lagervarer.Where(l => l.Id == id).ExecuteDeleteAsync();
        return Ok(await HentAsync());
    }

    // Grouped by the app; here sorted so the same butikkvare's lagervarer come together, oldest first
    private async Task<List<LagervareDto>> HentAsync() =>
        await db.Lagervarer
            .AsNoTracking()
            .OrderBy(l => l.Butikkvare.Navn).ThenBy(l => l.LagtInn)
            .Select(l => new LagervareDto(
                l.Id,
                l.ButikkvareId,
                l.Butikkvare.Navn,
                l.Butikkvare.Avdeling,
                l.Oppbevaring,
                l.Mengde,
                l.Enhet,
                l.LagtInn,
                l.BestFør))
            .ToListAsync();
}
