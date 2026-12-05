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

// The butikkvare can't be changed (delete it and put in another); moving keeps LagtInn
public record EndreLagervareRequest(Oppbevaring Oppbevaring, decimal? Mengde, Enhet? Enhet, DateOnly? BestFør);
