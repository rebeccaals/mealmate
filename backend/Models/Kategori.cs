namespace Mealmate.Api.Models;

public class Kategori
{
    /// <summary>A household can have at most this many kategorier, to keep the colours easy to tell apart.</summary>
    public const int MaksAntall = 5;

    public Guid Id { get; set; }
    public string Navn { get; set; } = string.Empty;
    public KategoriFarge Farge { get; set; } = KategoriFarge.Grønnteal;

    // Kategorier belong to måltider in the ukesmeny (how a måltid is made), not to oppskrifter
    public List<Måltid> Måltider { get; set; } = [];
}

// The fixed palette a kategori picks its colour from (shown on oppskrift cards and in the ukesmeny).
// Each colour is used by at most one kategori. Stored as text in the database.
// The actual colour values live in the frontend (index.css).
public enum KategoriFarge
{
    Grønnteal,
    Blåteal,
    Rosa,
    Blå,
    Smørgul,
    Lilla,
    Sjøglass,
    Lavendel,
}

public static class KategoriFarger
{
    /// <summary>The first colour in palette order that no kategori uses yet, or null when all are taken.</summary>
    public static KategoriFarge? FørsteLedige(IEnumerable<KategoriFarge> brukte)
    {
        var tatt = brukte.ToHashSet();
        return Enum.GetValues<KategoriFarge>().Cast<KategoriFarge?>().FirstOrDefault(f => !tatt.Contains(f!.Value));
    }
}
