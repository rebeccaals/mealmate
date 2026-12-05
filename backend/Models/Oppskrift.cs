namespace Mealmate.Api.Models;

public class Oppskrift
{
    public Guid Id { get; set; }
    public string Tittel { get; set; } = string.Empty;
    public string? Beskrivelse { get; set; }
    public int Porsjoner { get; set; }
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
    public List<Kategori> Kategorier { get; set; } = [];
}
