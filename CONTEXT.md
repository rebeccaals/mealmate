# Mealmate

A shared recipe book, weekly meal planner and shopping list for a household of two. Domain terms are Norwegian and used identically in the app and in code (e.g. `Oppskrift`, `GetOppskrifter()`); only technical words are English.

## Language

### Oppskrifter

**Oppskrift**:
A saved description of a dish: ingredienser, steps, and what it makes — a number of porsjoner, or of something else (its stykk).
_Avoid_: Rett, matrett

**Stykk**:
What an oppskrift makes when that isn't porsjoner, e.g. "brød" in "Gir 1 brød" or "boller" in "Gir 12 boller". Such an oppskrift isn't scaled to a måltid's porsjoner: the måltid has its own antall of it ("2 brød"), starting at the oppskrift's own number. On the oppskrift itself the number can be changed the same way.
_Avoid_: Enhet (that's for ingredienser), utbytte

**Kategori**:
A label on a måltid saying how it's made, e.g. "Mealprep", "Fra fryseren" or "Ingredienser kuttet opp". A måltid can have several. Each kategori has its own farge from a fixed palette of eight, used to colour måltider in the ukesmeny; no two kategorier share a farge. The household sets up its own kategorier. Not on oppskrifter (an oppskrift has måltidstyper instead). Deleting one only removes the label from its måltider.
_Avoid_: Tag, avdeling, måltidstype

**Laget**:
An oppskrift the household has made at least once. New oppskrifter are "aldri laget før"; "vi har laget dette" marks one as laget, and it can be set or unset by hand.
_Avoid_: Prøvd, testet, brukt

**Bilde**:
A photo on an oppskrift. An oppskrift can have several, in a chosen order; the first is shown on its card.
_Avoid_: Foto, image

**Ingrediens**:
A butikkvare with an amount and an enhet, as part of an oppskrift, e.g. "2 ss smør". Written as one line of free text and interpreted by the app.
_Avoid_: Råvare

**Merknad**:
Free text on an ingrediens describing how it's prepared or chosen, written after the first comma, e.g. "finhakket" in "1 løk, finhakket". Not part of the butikkvare.
_Avoid_: Kommentar, beskrivelse

**Enhet**:
One of a fixed set of units (g, kg, ml, dl, l, ts, ss, stk, fedd, pakke, boks, klype). Enheter of the same kind (weight, volume) are converted when summed; different kinds are kept side by side.
_Avoid_: Måleenhet

### Planlegging

**Ukesmeny**:
The plan for one week, Monday to Sunday, made up of måltider.
_Avoid_: Ukesplan, meny, kalender

**Måltidstype**:
One of five fixed kinds of meal: frokost, lunsj, middag, kvelds, snack. The same list is used for måltider in the ukesmeny and to say which kinds of meal an oppskrift suits; an oppskrift can suit several, or none. Not a kategori.
_Avoid_: Måltid (when meaning the type), kategori

**Måltid**:
One day + one måltidstype in an ukesmeny, e.g. "tirsdag middag". Has a number of porsjoner (default 2), zero or more oppskrifter, and an optional notat. Its oppskrifter are scaled to the måltid's porsjoner, except those with a stykk, which have their own antall in the måltid ("2 brød").
_Avoid_: Rute, slot, entry, menyoppskrift

**Notat**:
Free text on a måltid that needs no oppskrift and adds nothing to the handleliste, e.g. "Rester" or "Spiser ute".
_Avoid_: Kommentar

### Handel

**Butikkvare**:
Something the household buys, without an amount, e.g. "Smør" or "Dopapir". All butikkvarer are shared and used for autocomplete in both oppskrifter and the handleliste.
_Avoid_: Produkt, element, råvare, vareregister

**Avdeling**:
The part of the store a butikkvare is found in, e.g. "Meieri" or "Frukt og grønt". Each butikkvare has exactly one; the handleliste is grouped by avdeling in a household-chosen order.
_Avoid_: Kategori, seksjon, hylle

**Handleliste**:
The single shared list of varer the household needs to buy. There is only one; everything is added to it.
_Avoid_: Innkjøpsliste, ukens handleliste

**Vare**:
A butikkvare on the handleliste with a total amount, e.g. "Smør 250 g + 2 ss". Its amount is the sum of its kilder.
_Avoid_: Listevare, item, ingrediens (on the list)

**Kilde**:
The reason a vare is on the handleliste, with its share of the amount: a måltid, an oppskrift added directly, or a manual entry.
_Avoid_: Opphav, bidrag

**Har hjemme**:
How much of a vare the household says they already have, so it doesn't need buying: all of it, or an amount. "Har alt" means the amount needed when it was marked, so a vare whose need grows comes back with the difference. It only lasts for one shopping trip.
_Avoid_: Beholdning, lager (that's the matlager)

**Avkrysset**:
A vare marked as bought. Avkryssede varer are never changed automatically when a måltid changes; a mismatch is shown instead.
_Avoid_: Kjøpt, ferdig

**Ikke funnet**:
A vare the household was done with in the store without getting it, because it was sold out or not stocked. It is not added to the matlager, and it becomes an ordinary vare again for the next shopping trip.
_Avoid_: Utsolgt, mangler

### Hjemme

**Matlager**:
Everything the household has at home, across all oppbevaringer. There is only one, shared by the household.
_Avoid_: Beholdning, lager, hjemme, inventar

**Lagervare**:
One butikkvare put in one oppbevaring at one time, with an optional amount, the date it was put there and an optional best før date, e.g. "Kjøttdeig, fryser, 1 pakke, siden 3. oktober". Each time something is put in the matlager it becomes a new lagervare, so the same butikkvare can have several, even in the same oppbevaring.
_Avoid_: Vare (that's on the handleliste), beholdning, hjemmevare

**Oppbevaring**:
Where something is kept at home: one of four fixed places — kjøleskap, fryser, bod, kjøkkenskap.
_Avoid_: Plassering, lagringssted, skap, avdeling (that's the store)
