namespace Mealmate.Api.Models;

public class Ukesmeny
{
    public Guid Id { get; set; }
    public DateOnly Ukestart { get; set; }

    public List<Måltid> Måltider { get; set; } = [];
}

public class Måltid
{
    public const int StandardPorsjoner = 2;

    public Guid Id { get; set; }
    public DayOfWeek Dag { get; set; }
    public Måltidstype Måltidstype { get; set; }
    public int Porsjoner { get; set; } = StandardPorsjoner;
    public string? Notat { get; set; }

    // Set when the måltid is added to the handleliste. While true, the handleliste follows changes to
    // the måltid (ADR-006). Stays true after "fjern handlede varer", so the måltid isn't added twice.
    public bool IHandlelisten { get; set; }

    public Guid UkesmenyId { get; set; }
    public Ukesmeny Ukesmeny { get; set; } = null!;

    // Many-to-many: oppskrifter in porsjoner are scaled to its Porsjoner; one with a Stykk ("brød")
    // gets its own antall in MåltidOppskrifter instead
    public List<Oppskrift> Oppskrifter { get; set; } = [];
    // The same links, with the antall on each
    public List<MåltidOppskrift> MåltidOppskrifter { get; set; } = [];

    // How the måltid is made ("Mealprep", "Fra fryseren"); the first one colours it in the ukesmeny
    public List<Kategori> Kategorier { get; set; } = [];
}

// An oppskrift in a måltid. Antall: how many of the oppskrift's stykk the måltid gets ("2 brød");
// null = the oppskrift's own number. Only set for oppskrifter with a Stykk: the others follow the måltid's porsjoner
public class MåltidOppskrift
{
    public Guid MåltidId { get; set; }
    public Guid OppskriftId { get; set; }
    public int? Antall { get; set; }
}

public enum Måltidstype
{
    Frokost,
    Lunsj,
    Middag,
    Kvelds,
    // Added after the others: stored as a number on Måltid, so new values go last
    Snack,
}
