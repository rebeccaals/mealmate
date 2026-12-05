namespace Mealmate.Api.Models;

public class Oppskrift
{
    public Guid Id { get; set; }
    public string Tittel { get; set; } = string.Empty;
    public string? Beskrivelse { get; set; }
    // How much it makes: Porsjoner of them, each a porsjon, or (with Stykk) a thing: "1 brød", "12 boller"
    public int Porsjoner { get; set; }
    // What it makes, when that isn't porsjoner ("brød"). Such an oppskrift isn't scaled to a måltid's
    // porsjoner: a måltid gets the whole oppskrift
    public string? Stykk { get; set; }
    public int? ForberedelsestidMinutter { get; set; }
    public int? TilberedningstidMinutter { get; set; }
    public List<string> Steg { get; set; } = [];
    // The kinds of meal it suits (the same list as the ukesmeny): several, or none
    public List<Måltidstype> Måltidstyper { get; set; } = [];
    // Made at least once. New oppskrifter are "aldri laget før"; "Vi har laget dette" sets it
    public bool Laget { get; set; }
    public DateTime Opprettet { get; set; } = DateTime.UtcNow;

    public string OpprettetAvId { get; set; } = string.Empty;
    public AppUser OpprettetAv { get; set; } = null!;

    public List<Ingrediens> Ingredienser { get; set; } = [];
    public List<OppskriftBilde> Bilder { get; set; } = [];
}

// A photo on an oppskrift, stored in the database (made smaller in the browser first). The first
// in Rekkefølge is shown on the oppskrift's card. Never changed once stored: a new photo is a new row
public class OppskriftBilde
{
    public Guid Id { get; set; }
    public Guid OppskriftId { get; set; }
    public Oppskrift Oppskrift { get; set; } = null!;
    public int Rekkefølge { get; set; }
    public string Innholdstype { get; set; } = string.Empty;
    public byte[] Data { get; set; } = [];
    public DateTime Opprettet { get; set; } = DateTime.UtcNow;
}
