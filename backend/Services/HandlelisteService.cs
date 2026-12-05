using Mealmate.Api.Data;
using Mealmate.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Services;

// Keeps the handleliste in step with måltider (ADR-006). Everything that changes what a måltid
// needs — saving the måltid, editing or deleting an oppskrift in it — calls SynkMåltiderAsync.
public class HandlelisteService(AppDbContext db)
{
    // Recalculates the kilder of every given måltid that is in the handleliste. Kilder on avkryssede
    // varer are updated too (so the app can show "trenger nå …"), but the vare itself — its
    // avkrysset state and KjøptMengde — is never touched. Ids of måltider that no longer exist are ignored.
    public async Task SynkMåltiderAsync(IEnumerable<Guid> måltidIder)
    {
        var ider = måltidIder.Distinct().ToList();
        if (ider.Count == 0) return;

        var måltider = await db.Måltider
            .Where(m => ider.Contains(m.Id) && m.IHandlelisten)
            .Include(m => m.Oppskrifter).ThenInclude(o => o.Ingredienser)
            .Include(m => m.MåltidOppskrifter)
            .ToListAsync();
        if (måltider.Count == 0) return;

        var synkIder = måltider.Select(m => m.Id).ToList();
        await db.Kilder.Where(k => k.MåltidId != null && synkIder.Contains(k.MåltidId.Value)).ExecuteDeleteAsync();

        foreach (var måltid in måltider)
        {
            var behov = måltid.Oppskrifter.SelectMany(o => Skaler(o, IMåltid(o, måltid)));
            foreach (var (butikkvareId, mengde, enhet) in SummerPerButikkvareOgEnhet(behov))
            {
                var vare = await FinnEllerOpprettVareAsync(butikkvareId);
                db.Kilder.Add(new Kilde
                {
                    Vare = vare,
                    Type = KildeType.Måltid,
                    MåltidId = måltid.Id,
                    Mengde = mengde,
                    Enhet = enhet,
                });
            }
        }

        await db.SaveChangesAsync();
        await RyddTommeVarerAsync();
    }

    // Puts måltider in the handleliste. Måltider that are already there are left alone, so adding a
    // whole week twice doesn't double anything.
    public async Task LeggTilMåltiderAsync(IEnumerable<Guid> måltidIder)
    {
        var ider = måltidIder.Distinct().ToList();
        var nye = await db.Måltider.Where(m => ider.Contains(m.Id) && !m.IHandlelisten).ToListAsync();
        foreach (var m in nye) m.IHandlelisten = true;
        await db.SaveChangesAsync();
        await SynkMåltiderAsync(nye.Select(m => m.Id));
    }

    // "Legg til på nytt": puts måltider back in even if they're already marked as added, e.g. after
    // the varer were deleted by hand. Their kilder are recalculated, not added on top, so varer that
    // are still in the list aren't doubled.
    public async Task LeggTilMåltiderPåNyttAsync(IEnumerable<Guid> måltidIder)
    {
        var ider = måltidIder.Distinct().ToList();
        var måltider = await db.Måltider.Where(m => ider.Contains(m.Id)).ToListAsync();
        foreach (var m in måltider) m.IHandlelisten = true;
        await db.SaveChangesAsync();
        await SynkMåltiderAsync(måltider.Select(m => m.Id));
    }

    // Takes a måltid out of the handleliste: its kilder go, and varer left with nothing are removed
    // (unless avkrysset — those stay and show "trengs ikke lenger").
    public async Task FjernMåltidAsync(Guid måltidId)
    {
        var måltid = await db.Måltider.FindAsync(måltidId);
        if (måltid is null) return;

        måltid.IHandlelisten = false;
        await db.SaveChangesAsync();
        await db.Kilder.Where(k => k.MåltidId == måltidId).ExecuteDeleteAsync();
        await RyddTommeVarerAsync();
    }

    // A one-off top-up from an oppskrift, scaled to `porsjoner`. Not kept in sync afterwards.
    public async Task LeggTilOppskriftAsync(Oppskrift oppskrift, int porsjoner, string userId)
    {
        foreach (var (butikkvareId, mengde, enhet) in SummerPerButikkvareOgEnhet(Skaler(oppskrift, porsjoner)))
        {
            var vare = await FinnEllerOpprettVareAsync(butikkvareId);
            db.Kilder.Add(new Kilde
            {
                Vare = vare,
                Type = KildeType.Oppskrift,
                OppskriftId = oppskrift.Id,
                Mengde = mengde,
                Enhet = enhet,
                LagtTilAvId = userId,
            });
        }
        await db.SaveChangesAsync();
    }

    public async Task LeggTilManueltAsync(Guid butikkvareId, decimal? mengde, Enhet? enhet, string userId)
    {
        var vare = await FinnEllerOpprettVareAsync(butikkvareId);
        db.Kilder.Add(new Kilde
        {
            Vare = vare,
            Type = KildeType.Manuell,
            Mengde = mengde,
            Enhet = enhet,
            LagtTilAvId = userId,
        });
        await db.SaveChangesAsync();
    }

    // Replaces what the household has at home of a vare. False if the vare doesn't exist.
    public async Task<bool> SettHarHjemmeAsync(Guid vareId, IEnumerable<(decimal? Mengde, Enhet? Enhet)> mengder)
    {
        if (!await db.Varer.AnyAsync(v => v.Id == vareId)) return false;

        await db.HjemmeMengder.Where(h => h.VareId == vareId).ExecuteDeleteAsync();
        db.HjemmeMengder.AddRange(mengder.Select(m => new HjemmeMengde { VareId = vareId, Mengde = m.Mengde, Enhet = m.Enhet }));
        await db.SaveChangesAsync();
        return true;
    }

    // Marks a vare as ikke funnet (or takes the mark off). It can't be avkrysset at the same time,
    // so marking it unticks it. False if the vare doesn't exist.
    public async Task<bool> SettIkkeFunnetAsync(Guid vareId, bool ikkeFunnet)
    {
        var vare = await db.Varer.FindAsync(vareId);
        if (vare is null) return false;

        vare.IkkeFunnet = ikkeFunnet;
        if (ikkeFunnet)
        {
            vare.Avkrysset = false;
            vare.KjøptMengde = null;
            vare.AvkryssetAvId = null;
            vare.AvkryssetTidspunkt = null;
        }
        await db.SaveChangesAsync();
        return true;
    }

    // "Fjern handlede" after shopping: the avkryssede varer and the ones the household had at home
    // go. Har hjemme only lasts one shopping trip, so it's cleared on the varer that stay — otherwise
    // next week's need would be hidden by this week's. Ikke funnet varer stay for the next trip, as
    // ordinary varer again. Måltider stay marked as added (ADR-006).
    public async Task FjernHandledeAsync(IEnumerable<Guid> hjemmeIder)
    {
        var ider = hjemmeIder.ToList();
        await db.Varer.Where(v => v.Avkrysset || (ider.Contains(v.Id) && !v.IkkeFunnet)).ExecuteDeleteAsync();
        await db.HjemmeMengder.ExecuteDeleteAsync();
        await db.Varer.Where(v => v.IkkeFunnet).ExecuteUpdateAsync(s => s.SetProperty(v => v.IkkeFunnet, false));
    }

    // Removes varer that nothing needs any more. Avkryssede varer stay: they were bought.
    public Task RyddTommeVarerAsync() =>
        db.Varer.Where(v => !v.Avkrysset && !v.Kilder.Any()).ExecuteDeleteAsync();

    // Looks in the change tracker first, so several kilder for the same new vare in one save share it
    private async Task<Vare> FinnEllerOpprettVareAsync(Guid butikkvareId)
    {
        var vare = db.Varer.Local.FirstOrDefault(v => v.ButikkvareId == butikkvareId)
            ?? await db.Varer.FirstOrDefaultAsync(v => v.ButikkvareId == butikkvareId);
        if (vare is not null) return vare;

        vare = new Vare { ButikkvareId = butikkvareId };
        db.Varer.Add(vare);
        return vare;
    }

    // How much of the oppskrift a måltid gets: scaled to its porsjoner, or — when it makes something
    // other than porsjoner ("brød") — the antall chosen in the måltid, by default the oppskrift's own number
    private static int IMåltid(Oppskrift oppskrift, Måltid måltid) =>
        oppskrift.Stykk is null
            ? måltid.Porsjoner
            : måltid.MåltidOppskrifter.FirstOrDefault(x => x.OppskriftId == oppskrift.Id)?.Antall ?? oppskrift.Porsjoner;

    // Every ingrediens scaled from the oppskrift's porsjoner to `porsjoner`
    private static IEnumerable<(Guid ButikkvareId, decimal? Mengde, Enhet? Enhet)> Skaler(Oppskrift oppskrift, int porsjoner)
    {
        var faktor = (decimal)porsjoner / Math.Max(oppskrift.Porsjoner, 1);
        return oppskrift.Ingredienser.Select(i => (i.ButikkvareId, i.Mengde * faktor, i.Enhet));
    }

    // Same butikkvare + same enhet → one line. Different enheter stay apart here; converting g ↔ kg
    // etc. is done when the list is displayed (packages/schemas/src/handleliste.ts).
    private static IEnumerable<(Guid ButikkvareId, decimal? Mengde, Enhet? Enhet)> SummerPerButikkvareOgEnhet(
        IEnumerable<(Guid ButikkvareId, decimal? Mengde, Enhet? Enhet)> linjer) =>
        linjer
            .GroupBy(l => (l.ButikkvareId, l.Enhet))
            .Select(g => (
                g.Key.ButikkvareId,
                g.Any(l => l.Mengde is not null) ? Math.Round(g.Sum(l => l.Mengde ?? 0), 2) : (decimal?)null,
                g.Key.Enhet));
}
