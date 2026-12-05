using Mealmate.Api.Models;

namespace Mealmate.Api.DTOs;

public record LagervareDto(
    Guid Id,
    Guid ButikkvareId,
    string Navn,
    Avdeling Avdeling,
    Oppbevaring Oppbevaring,
    decimal? Mengde,
    Enhet? Enhet,
    DateTime LagtInn,
    DateOnly? BestFør);

// Same butikkvare-by-name rule as the handleliste: reused if it exists, otherwise created in Avdeling
public record LeggInnLagervareRequest(
    string ButikkvareNavn,
    Avdeling? Avdeling,
    Oppbevaring Oppbevaring,
    decimal? Mengde,
    Enhet? Enhet,
    DateOnly? BestFør);

// "Legg i matlageret?" after shopping: several at once, by butikkvare (they're already known)
public record LeggInnFraHandlelistenRequest(List<LagervareFraHandlelisten> Lagervarer);

public record LagervareFraHandlelisten(Guid ButikkvareId, Oppbevaring Oppbevaring, decimal? Mengde, Enhet? Enhet);

// "Vi har laget dette": lagervarer that were used up go, and the ones with some left get a new amount
// (in their own enhet). Lagervarer that are gone already are skipped.
public record BrukLagervarerRequest(List<Guid> BruktOpp, List<LagervareIgjen> Igjen);

public record LagervareIgjen(Guid Id, decimal Mengde);

// The butikkvare can't be changed (delete it and put in another); moving keeps LagtInn
public record EndreLagervareRequest(Oppbevaring Oppbevaring, decimal? Mengde, Enhet? Enhet, DateOnly? BestFør);
