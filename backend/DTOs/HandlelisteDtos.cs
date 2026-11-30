using Mealmate.Api.Models;

namespace Mealmate.Api.DTOs;

public record HandlelisteDto(List<Avdeling> Avdelingsrekkefølge, List<VareDto> Varer);

public record VareDto(
    Guid Id,
    Guid ButikkvareId,
    string Navn,
    Avdeling Avdeling,
    bool Avkrysset,
    string? KjøptMengde,
    string? AvkryssetAv,
    List<KildeDto> Kilder);

// Describes where a kilde comes from, ready to show: "Tirsdag middag (uke 48)", "Kyllinggryte", "Lagt til av Rebecca"
public record KildeDto(
    Guid Id,
    KildeType Type,
    decimal? Mengde,
    Enhet? Enhet,
    Guid? MåltidId,
    string? Ukestart,
    DayOfWeek? Dag,
    Måltidstype? Måltidstype,
    Guid? OppskriftId,
    string? OppskriftTittel,
    string? LagtTilAv);

public record LeggTilMåltiderRequest(List<Guid> MåltidIder);

public record LeggTilOppskriftRequest(Guid OppskriftId, int Porsjoner);

// Same butikkvare-by-name rule as oppskrifter: reused if it exists, otherwise created in Avdeling
public record LeggTilVareRequest(string ButikkvareNavn, Avdeling? Avdeling, decimal? Mengde, Enhet? Enhet);

public record KryssAvRequest(bool Avkrysset, string? KjøptMengde);
