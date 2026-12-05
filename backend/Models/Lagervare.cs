namespace Mealmate.Api.Models;

// One butikkvare put in one oppbevaring at one time (CONTEXT.md). Each time something is put in the
// matlager it becomes a new lagervare, so the same butikkvare can have several, each with its own dates.
public class Lagervare
{
    public Guid Id { get; set; }

    public Guid ButikkvareId { get; set; }
    public Butikkvare Butikkvare { get; set; } = null!;

    public Oppbevaring Oppbevaring { get; set; }

    // Optional; the app only shows it, never calculates the handleliste from it
    public decimal? Mengde { get; set; }
    public Enhet? Enhet { get; set; }

    // Set when it's put in; kept when it's moved to another oppbevaring
    public DateTime LagtInn { get; set; } = DateTime.UtcNow;
    public DateOnly? BestFør { get; set; }
}

// Where something is kept at home. Fixed, like avdelinger. Stored as text in the database.
public enum Oppbevaring
{
    Kjøleskap,
    Fryser,
    Kjøkkenskap,
    Bod,
}
