using Mealmate.Api.Models;

namespace Mealmate.Api.DTOs;

public record HandlelisteDto(List<Avdeling> Avdelingsrekkefølge, List<VareDto> Varer);

public record VareDto(
    Guid Id,
    Guid ButikkvareId,
    string Navn,
    Avdeling Avdeling,
    bool Avkrysset,
    bool IkkeFunnet,
    string? KjøptMengde,
    string? AvkryssetAv,
    List<KildeDto> Kilder,
    List<MengdeDto> HarHjemme);

// An amount without anything else, e.g. one har hjemme amount. Both null = "har alt" for what has no amount.
public record MengdeDto(decimal? Mengde, Enhet? Enhet);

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

public record IkkeFunnetRequest(bool IkkeFunnet);

// Replaces the vare's har hjemme amounts; an empty list clears it ("Trenger likevel")
public record HarHjemmeRequest(List<MengdeDto> Mengder);

// HjemmeIder: the varer the app shows in "Har hjemme" (all of the need is at home). They are removed
// together with the avkryssede ones; the app works this out, since it does the unit conversion.
public record FjernHandledeRequest(List<Guid> HjemmeIder);
