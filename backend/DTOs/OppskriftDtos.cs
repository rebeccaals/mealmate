using Mealmate.Api.Models;

namespace Mealmate.Api.DTOs;

public record OppskriftListDto(
    Guid Id,
    string Tittel,
    string? Beskrivelse,
    int Porsjoner,
    string? Stykk,
    int? ForberedelsestidMinutter,
    int? TilberedningstidMinutter,
    List<Måltidstype> Måltidstyper,
    bool Laget,
    Guid? Forsidebilde);

public record OppskriftDetailDto(
    Guid Id,
    string Tittel,
    string? Beskrivelse,
    int Porsjoner,
    string? Stykk,
    int? ForberedelsestidMinutter,
    int? TilberedningstidMinutter,
    List<string> Steg,
    List<IngrediensDto> Ingredienser,
    List<Måltidstype> Måltidstyper,
    bool Laget,
    List<Guid> Bilder);

// Navn and Avdeling come from the butikkvare
public record IngrediensDto(
    Guid Id,
    Guid ButikkvareId,
    string Navn,
    Avdeling Avdeling,
    decimal? Mengde,
    Enhet? Enhet,
    string? Merknad);

public record OppskriftRequest(
    string Tittel,
    string? Beskrivelse,
    int Porsjoner,
    int? ForberedelsestidMinutter,
    int? TilberedningstidMinutter,
    List<IngrediensRequestItem> Ingredienser,
    List<string> Steg,
    List<Måltidstype>? Måltidstyper = null,
    // "brød": it makes Porsjoner brød. Null or blank: porsjoner
    string? Stykk = null);

// The butikkvare is given by name: an existing one is reused (ignoring case), otherwise it's
// created with the given Avdeling (or Annet). Ingredienser are stored in the order they're sent.
public record IngrediensRequestItem(
    string ButikkvareNavn,
    Avdeling? Avdeling,
    decimal? Mengde,
    Enhet? Enhet,
    string? Merknad);

// "Vi har laget dette" (several oppskrifter in a måltid), or set by hand on one oppskrift
public record LagetRequest(List<Guid> OppskriftIder, bool Laget);

// The new order of an oppskrift's bilder: all its bilde ids, first = shown on the card
public record BildeRekkefølgeRequest(List<Guid> BildeIder);
