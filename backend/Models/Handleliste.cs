namespace Mealmate.Api.Models;

// There is one shared handleliste (ADR-006), so it has no table of its own: it *is* all Vare rows.

// A butikkvare on the handleliste. Its amount isn't stored — it's the sum of its kilder.
public class Vare
{
    public Guid Id { get; set; }

    // At most one vare per butikkvare
    public Guid ButikkvareId { get; set; }
    public Butikkvare Butikkvare { get; set; } = null!;

    public DateTime Opprettet { get; set; } = DateTime.UtcNow;

    // Avkryssede varer are never changed automatically. KjøptMengde is the amount as shown when it
    // was checked off (e.g. "500 g"), so the app can show "kjøpt 500 g, trenger nå 700 g".
    public bool Avkrysset { get; set; }
    public string? KjøptMengde { get; set; }
    public string? AvkryssetAvId { get; set; }
    public AppUser? AvkryssetAv { get; set; }
    public DateTime? AvkryssetTidspunkt { get; set; }

    // Ikke funnet: done with in the store without getting it (sold out, not stocked). The other way
    // to tick a vare, so avkrysset keeps meaning bought; never both. "Fjern handlede" keeps the vare
    // and makes it ordinary again, ready for the next shopping trip.
    public bool IkkeFunnet { get; set; }

    public List<Kilde> Kilder { get; set; } = [];

    // Har hjemme: what the household already has of this vare, so it doesn't need buying. Empty =
    // not marked. Kept when the kilder are recalculated, and cleared by "fjern handlede".
    public List<HjemmeMengde> HarHjemme { get; set; } = [];
}

// One amount of a vare the household has at home. "Har alt" is stored as the amount needed when it
// was marked (one per kind of enhet), plus one without an amount if the need has kilder without
// one ("salt"). The app works out what's left to buy (packages/schemas/src/handleliste.ts).
public class HjemmeMengde
{
    public Guid Id { get; set; }

    public Guid VareId { get; set; }
    public Vare Vare { get; set; } = null!;

    public decimal? Mengde { get; set; }
    public Enhet? Enhet { get; set; }
}

// Why a vare is on the list, and how much of it this reason needs.
public class Kilde
{
    public Guid Id { get; set; }

    public Guid VareId { get; set; }
    public Vare Vare { get; set; } = null!;

    public KildeType Type { get; set; }

    // Type Måltid: kept in sync with the måltid. Deleted together with the måltid.
    public Guid? MåltidId { get; set; }
    public Måltid? Måltid { get; set; }

    // Type Oppskrift: a one-off top-up from an oppskrift; not synced. Survives the oppskrift being deleted.
    public Guid? OppskriftId { get; set; }
    public Oppskrift? Oppskrift { get; set; }

    // Both null for e.g. "salt"
    public decimal? Mengde { get; set; }
    public Enhet? Enhet { get; set; }

    public string? LagtTilAvId { get; set; }
    public AppUser? LagtTilAv { get; set; }
    public DateTime Opprettet { get; set; } = DateTime.UtcNow;
}

public enum KildeType
{
    Måltid,
    Oppskrift,
    Manuell,
}

// The household's order of avdelinger on the handleliste (to match their usual store)
public class AvdelingPosisjon
{
    public Avdeling Avdeling { get; set; }
    public int Posisjon { get; set; }
}
