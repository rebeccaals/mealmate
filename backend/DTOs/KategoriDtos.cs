using Mealmate.Api.Models;

namespace Mealmate.Api.DTOs;

// A kategori as part of a måltid
public record KategoriDto(Guid Id, string Navn, KategoriFarge Farge);

// A kategori in the list of all kategorier — also says how many måltider use it,
// so the frontend can warn before deleting
public record KategoriListeDto(Guid Id, string Navn, KategoriFarge Farge, int AntallMåltider);

// Farge left out: on create the first free colour is picked; on update the colour is kept
public record KategoriRequest(string Navn, KategoriFarge? Farge);
