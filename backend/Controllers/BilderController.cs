using Mealmate.Api.Data;
using Mealmate.Api.DTOs;
using Mealmate.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Controllers;

// Photos on oppskrifter. Uploading, deleting and reordering need a login and return the oppskrift's
// bilde ids in order. Fetching a photo doesn't: an <img> can't send the JWT, so the random id is
// what keeps it private. A stored photo never changes, so it can be cached for good.
[ApiController]
[Authorize]
public class BilderController(AppDbContext db) : ControllerBase
{
    public const int MaksPerOppskrift = 10;
    public const int MaksBytes = 5 * 1024 * 1024;
    private static readonly string[] Typer = ["image/jpeg", "image/png", "image/webp"];

    [HttpGet("api/bilder/{id:guid}")]
    [AllowAnonymous]
    [ResponseCache(Duration = 31536000, Location = ResponseCacheLocation.Any)]
    public async Task<IActionResult> Hent(Guid id)
    {
        var bilde = await db.OppskriftBilder
            .Where(b => b.Id == id)
            .Select(b => new { b.Data, b.Innholdstype })
            .FirstOrDefaultAsync();
        return bilde is null ? NotFound() : File(bilde.Data, bilde.Innholdstype);
    }

    [HttpPost("api/oppskrifter/{oppskriftId:guid}/bilder")]
    [RequestSizeLimit(MaksBytes + 64 * 1024)]
    public async Task<IActionResult> LastOpp(Guid oppskriftId, IFormFile fil)
    {
        if (!await db.Oppskrifter.AnyAsync(o => o.Id == oppskriftId))
            return NotFound();
        if (!Typer.Contains(fil.ContentType))
            return BadRequest("Bildet må være JPEG, PNG eller WebP.");
        if (fil.Length is 0 or > MaksBytes)
            return BadRequest("Bildet er for stort (maks 5 MB).");

        var antall = await db.OppskriftBilder.CountAsync(b => b.OppskriftId == oppskriftId);
        if (antall >= MaksPerOppskrift)
            return Conflict($"En oppskrift kan ha maks {MaksPerOppskrift} bilder.");

        using var minne = new MemoryStream();
        await fil.CopyToAsync(minne);
        var sist = await db.OppskriftBilder
            .Where(b => b.OppskriftId == oppskriftId)
            .MaxAsync(b => (int?)b.Rekkefølge) ?? -1;
        db.OppskriftBilder.Add(new OppskriftBilde
        {
            OppskriftId = oppskriftId,
            Rekkefølge = sist + 1,
            Innholdstype = fil.ContentType,
            Data = minne.ToArray(),
        });
        await db.SaveChangesAsync();
        return Ok(await BildeIder(oppskriftId));
    }

    [HttpDelete("api/oppskrifter/{oppskriftId:guid}/bilder/{id:guid}")]
    public async Task<IActionResult> Slett(Guid oppskriftId, Guid id)
    {
        await db.OppskriftBilder.Where(b => b.Id == id && b.OppskriftId == oppskriftId).ExecuteDeleteAsync();
        return Ok(await BildeIder(oppskriftId));
    }

    // Ids not on the oppskrift are ignored; its bilder not in the list keep their place after the others
    [HttpPut("api/oppskrifter/{oppskriftId:guid}/bilder/rekkefolge")]
    public async Task<IActionResult> EndreRekkefølge(Guid oppskriftId, [FromBody] BildeRekkefølgeRequest request)
    {
        var bilder = await db.OppskriftBilder
            .Where(b => b.OppskriftId == oppskriftId)
            .OrderBy(b => b.Rekkefølge)
            .ToListAsync();
        var ordnet = bilder
            .OrderBy(b => request.BildeIder.IndexOf(b.Id) is var i and >= 0 ? i : int.MaxValue)
            .ToList();
        for (var i = 0; i < ordnet.Count; i++)
            ordnet[i].Rekkefølge = i;
        await db.SaveChangesAsync();
        return Ok(await BildeIder(oppskriftId));
    }

    private Task<List<Guid>> BildeIder(Guid oppskriftId) =>
        db.OppskriftBilder
            .Where(b => b.OppskriftId == oppskriftId)
            .OrderBy(b => b.Rekkefølge)
            .Select(b => b.Id)
            .ToListAsync();
}
