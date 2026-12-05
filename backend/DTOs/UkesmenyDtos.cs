using Mealmate.Api.Models;

namespace Mealmate.Api.DTOs;

public record UkesmenyDto(string Ukestart, List<MåltidDto> Måltider);

public record MåltidDto(
    Guid Id,
    DayOfWeek Dag,
    Måltidstype Måltidstype,
    int Porsjoner,
    string? Notat,
    bool IHandlelisten,
    List<MåltidOppskriftDto> Oppskrifter,
    List<KategoriDto> Kategorier);

// Porsjoner and Stykk: what the oppskrift makes. Antall: how many of its stykk this måltid gets
// ("2 brød"); null for an oppskrift in porsjoner, which follows the måltid's porsjoner
// "Rediger" in the ukesmeny: the måltider to remove from one week
public record FjernMåltiderRequest(List<Guid> MåltidIder);

public record MåltidOppskriftDto(Guid Id, string Tittel, int Porsjoner, string? Stykk, int? Antall);

// Replaces the whole måltid (upsert). Empty oppskrifter + empty notat removes the måltid (kategorier
// alone don't keep it). KategoriIder left out keeps the måltid's kategorier as they are.
// Antall: per oppskrift with a stykk, how many the måltid gets ("2 brød"). One left out keeps its antall
// (a new one gets the oppskrift's own number); ignored for oppskrifter in porsjoner.
public record SaveMåltidRequest(
    int Porsjoner,
    string? Notat,
    List<Guid> OppskriftIder,
    List<Guid>? KategoriIder = null,
    Dictionary<Guid, int>? Antall = null);
