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

// Porsjoner and Stykk: what the oppskrift makes. With Stykk it's made whole, whatever the måltid's porsjoner
public record MåltidOppskriftDto(Guid Id, string Tittel, int Porsjoner, string? Stykk);

// Replaces the whole måltid (upsert). Empty oppskrifter + empty notat removes the måltid (kategorier
// alone don't keep it). KategoriIder left out keeps the måltid's kategorier as they are.
public record SaveMåltidRequest(int Porsjoner, string? Notat, List<Guid> OppskriftIder, List<Guid>? KategoriIder = null);
