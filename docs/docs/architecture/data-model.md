---
sidebar_position: 2
---

# Data Model

Domain terms are Norwegian — see `CONTEXT.md` at the repo root for definitions and [ADR-005](../decisions/adr-005-norwegian-domain-terms.md) for why.

## Entity overview (current)

```
AppUser
  id, email, displayName

Oppskrift
  id, tittel, beskrivelse, porsjoner, stykk? (max 30: "brød"; null = porsjoner)
  forberedelsestidMinutter?, tilberedningstidMinutter?
  steg[]
  måltidstyper[] (Frokost|Lunsj|Middag|Kvelds|Snack — what it suits; stored by name as text[])
  laget (bool, false = "aldri laget før")
  opprettet, opprettetAvId → AppUser
  ingredienser[] → OppskriftBilde
  id, oppskriftId → Oppskrift (cascade), rekkefølge (0 = on the card)
  innholdstype (image/jpeg|png|webp), data (bytea, made smaller in the browser), opprettet

Ingrediens

Ingrediens
  id, rekkefølge
  butikkvareId → Butikkvare
  mengde?, enhet? (g|kg|ml|dl|l|ts|ss|stk|fedd|pakke|boks|klype — both set or both null)
  merknad? (max 200)
  oppskriftId → Oppskrift

Butikkvare
  id, navn (unique ignoring case), avdeling (FruktOgGrønt|Brød|KjøttOgFisk|Meieri|Tørrvarer|Frys|Drikke|Husholdning|Annet)

Kategori
  id, navn
  farge (enum KategoriFarge: Grønnteal | Blåteal | Rosa | Blå | Smørgul | Lilla | Sjøglass | Lavendel — each used by at most one kategori)
  måltider[] ↔ Måltid

Ukesmeny
  id, ukestart (Monday's date)
  måltider[] → Måltid

Måltid
  id, dag (DayOfWeek), måltidstype (Frokost|Lunsj|Middag|Kvelds|Snack — stored as a number, so new ones go last)
  porsjoner (default 2), notat? (max 200)
  iHandlelisten (added to the handleliste; the list follows changes)
  ukesmenyId → Ukesmeny            unique (ukesmenyId, dag, måltidstype)
  oppskrifter[] ↔ Oppskrift (many-to-many, join table MåltidOppskrift with antall?: how many of a
    stykk-oppskrift the måltid gets, "2 brød"; null = the oppskrift's own number, or porsjoner)
  kategorier[] ↔ Kategori (many-to-many, join table KategoriMåltid — how it's made; the first by name colours it)

Vare                               (the handleliste = all Vare rows; there is only one list)
  id, butikkvareId → Butikkvare    unique
  avkrysset, kjøptMengde?, avkryssetAvId? → AppUser, avkryssetTidspunkt?
  kilder[] → Kilde                 amount = sum of kilder, not stored
  harHjemme[] → HjemmeMengde       subtracted from the amount; cleared by "fjern handlede"

Kilde
  id, vareId → Vare
  type (Måltid|Oppskrift|Manuell)
  måltidId? → Måltid (cascade), oppskriftId? → Oppskrift (set null)
  mengde?, enhet?, lagtTilAvId? → AppUser

HjemmeMengde                       (har hjemme on a vare)
  id, vareId → Vare (cascade), mengde?, enhet?

AvdelingPosisjon
  avdeling (PK), posisjon

Lagervare                          (the matlager = all Lagervare rows; one per time something is put in)
  id, butikkvareId → Butikkvare (restrict)
  oppbevaring (Kjøleskap|Fryser|Kjøkkenskap|Bod)
  mengde?, enhet?, lagtInn, bestFør? (date)
```

See [ADR-006](../decisions/adr-006-one-shared-handleliste.md) for why the handleliste works this way.
