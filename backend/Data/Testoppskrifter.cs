using Mealmate.Api.Models;
using Mealmate.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace Mealmate.Api.Data;

// Test oppskrifter for local development, so you don't have to type them in by hand.
// Run once, by hand: `docker compose run --rm backend --seed-testoppskrifter` (see Program.cs;
// refuses to run outside Development). Only adds oppskrifter whose tittel doesn't exist yet, so
// running it twice does no harm and it never touches your own oppskrifter.
//
// They're chosen to exercise the handleliste: shared butikkvarer across oppskrifter (løk,
// hvitløk, kjøttdeig, smør, melk), units that convert (g/kg, dl/ml, ts/ss), units that
// don't (fedd, boks, pakke), ingredienser without an amount, and every avdeling.
public static class Testoppskrifter
{
    private record I(string Navn, Avdeling Avdeling, decimal? Mengde = null, Enhet? Enhet = null, string? Merknad = null);

    private record O(string Tittel, string Beskrivelse, int Porsjoner, int? Forberedelse, int? Tilberedning,
        string[] Kategorier, I[] Ingredienser, string[] Steg);

    private static readonly O[] Oppskrifter =
    [
        new("Kyllinggryte med karri", "Mild og kremet hverdagsgryte.", 4, 15, 25, ["Middag", "Hverdag"],
        [
            new("Kyllingfilet", Avdeling.KjøttOgFisk, 600, Enhet.G, "i biter"),
            new("Løk", Avdeling.FruktOgGrønt, 1, Enhet.Stk, "finhakket"),
            new("Hvitløk", Avdeling.FruktOgGrønt, 2, Enhet.Fedd, "presset"),
            new("Karri", Avdeling.Tørrvarer, 1, Enhet.Ss),
            new("Hakkede tomater", Avdeling.Tørrvarer, 1, Enhet.Boks),
            new("Matfløte", Avdeling.Meieri, 3, Enhet.Dl),
            new("Ris", Avdeling.Tørrvarer, 3, Enhet.Dl),
            new("Salt", Avdeling.Tørrvarer),
        ],
        ["Brun kyllingen i en stor kjele.", "Tilsett løk, hvitløk og karri og stek et par minutter.", "Hell i tomater og fløte, og la det småkoke i 15 minutter.", "Server med ris."]),

        new("Taco", "Fredagsklassiker.", 4, 15, 15, ["Middag", "Helg"],
        [
            new("Kjøttdeig", Avdeling.KjøttOgFisk, 400, Enhet.G),
            new("Tacokrydder", Avdeling.Tørrvarer, 1, Enhet.Pakke),
            new("Tortillalefser", Avdeling.Brød, 1, Enhet.Pakke),
            new("Isbergsalat", Avdeling.FruktOgGrønt, 1, Enhet.Stk),
            new("Tomat", Avdeling.FruktOgGrønt, 2, Enhet.Stk, "i terninger"),
            new("Agurk", Avdeling.FruktOgGrønt, 0.5m, Enhet.Stk),
            new("Mais", Avdeling.Tørrvarer, 1, Enhet.Boks),
            new("Revet ost", Avdeling.Meieri, 200, Enhet.G),
            new("Rømme", Avdeling.Meieri, 3, Enhet.Dl),
        ],
        ["Brun kjøttdeigen og tilsett tacokrydder og vann etter pakken.", "Kutt grønnsakene.", "Varm lefsene og server alt på bordet."]),

        new("Spaghetti bolognese", "Enkel kjøttsaus som blir bedre dagen etter.", 4, 10, 40, ["Middag", "Hverdag"],
        [
            new("Kjøttdeig", Avdeling.KjøttOgFisk, 0.4m, Enhet.Kg),
            new("Løk", Avdeling.FruktOgGrønt, 1, Enhet.Stk, "finhakket"),
            new("Hvitløk", Avdeling.FruktOgGrønt, 3, Enhet.Fedd),
            new("Gulrot", Avdeling.FruktOgGrønt, 2, Enhet.Stk, "revet"),
            new("Hakkede tomater", Avdeling.Tørrvarer, 2, Enhet.Boks),
            new("Tomatpuré", Avdeling.Tørrvarer, 2, Enhet.Ss),
            new("Spaghetti", Avdeling.Tørrvarer, 400, Enhet.G),
            new("Parmesan", Avdeling.Meieri, null, null, "til servering"),
        ],
        ["Brun kjøttdeigen med løk, hvitløk og gulrot.", "Tilsett tomater og tomatpuré, og la sausen koke i minst 30 minutter.", "Kok spaghetti og server med parmesan."]),

        new("Ovnsbakt laks med poteter", "Rask fiskemiddag på ett brett.", 2, 10, 25, ["Middag", "Fisk"],
        [
            new("Laksefilet", Avdeling.KjøttOgFisk, 400, Enhet.G),
            new("Poteter", Avdeling.FruktOgGrønt, 600, Enhet.G, "i båter"),
            new("Brokkoli", Avdeling.FruktOgGrønt, 1, Enhet.Stk),
            new("Smør", Avdeling.Meieri, 2, Enhet.Ss),
            new("Sitron", Avdeling.FruktOgGrønt, 1, Enhet.Stk),
            new("Salt", Avdeling.Tørrvarer),
        ],
        ["Stek potetbåtene på 220 °C i 10 minutter.", "Legg på laks og brokkoli og stek 15 minutter til.", "Server med smeltet smør og sitron."]),

        new("Pannekaker", "Tynne pannekaker – også perfekt til kvelds.", 4, 10, 20, ["Middag", "Kvelds", "Vegetar"],
        [
            new("Hvetemel", Avdeling.Tørrvarer, 3, Enhet.Dl),
            new("Melk", Avdeling.Meieri, 6, Enhet.Dl),
            new("Egg", Avdeling.Meieri, 3, Enhet.Stk),
            new("Salt", Avdeling.Tørrvarer, 1, Enhet.Klype),
            new("Smør", Avdeling.Meieri, 50, Enhet.G, "til steking"),
            new("Syltetøy", Avdeling.Tørrvarer, null, null, "til servering"),
        ],
        ["Visp mel og halvparten av melken klumpfritt.", "Tilsett resten av melken, egg og salt. La røren svelle i 15 minutter.", "Stek tynne pannekaker i smør."]),

        new("Havregrøt", "Varm og mettende frokost.", 2, 2, 8, ["Frokost", "Vegetar", "Rask"],
        [
            new("Havregryn", Avdeling.Tørrvarer, 2, Enhet.Dl),
            new("Melk", Avdeling.Meieri, 400, Enhet.Ml),
            new("Salt", Avdeling.Tørrvarer, 1, Enhet.Klype),
            new("Kanel", Avdeling.Tørrvarer, 1, Enhet.Ts),
            new("Banan", Avdeling.FruktOgGrønt, 1, Enhet.Stk, "i skiver"),
        ],
        ["Kok opp havregryn, melk og salt under omrøring.", "La grøten småkoke til den er tykk nok.", "Topp med banan og kanel."]),

        new("Smoothie med bær", "Frokost på fem minutter.", 2, 5, null, ["Frokost", "Vegetar", "Rask"],
        [
            new("Banan", Avdeling.FruktOgGrønt, 2, Enhet.Stk),
            new("Frosne bær", Avdeling.Frys, 200, Enhet.G),
            new("Yoghurt naturell", Avdeling.Meieri, 2, Enhet.Dl),
            new("Appelsinjuice", Avdeling.Drikke, 1, Enhet.Dl),
        ],
        ["Kjør alt i en blender til det er glatt."]),

        new("Kyllingsalat med feta", "Lett lunsj eller lettvint middag.", 2, 15, 10, ["Lunsj", "Rask"],
        [
            new("Kyllingfilet", Avdeling.KjøttOgFisk, 300, Enhet.G),
            new("Salatmiks", Avdeling.FruktOgGrønt, 1, Enhet.Pakke),
            new("Agurk", Avdeling.FruktOgGrønt, 0.5m, Enhet.Stk),
            new("Cherrytomater", Avdeling.FruktOgGrønt, 250, Enhet.G, "delt i to"),
            new("Fetaost", Avdeling.Meieri, 100, Enhet.G),
            new("Olivenolje", Avdeling.Tørrvarer, 2, Enhet.Ss),
        ],
        ["Stek kyllingen gjennom og skjær i strimler.", "Bland salaten med agurk, tomater og feta.", "Legg kyllingen over og drypp med olivenolje."]),

        new("Brødskiver med egg og avokado", "Enkel lunsj eller kvelds.", 2, 10, 10, ["Lunsj", "Kvelds", "Vegetar"],
        [
            new("Grovbrød", Avdeling.Brød),
            new("Egg", Avdeling.Meieri, 4, Enhet.Stk),
            new("Avokado", Avdeling.FruktOgGrønt, 1, Enhet.Stk),
            new("Smør", Avdeling.Meieri, 1, Enhet.Ss),
            new("Salt", Avdeling.Tørrvarer),
        ],
        ["Kok eggene i 8 minutter.", "Smør brødskivene, legg på avokado og egg i skiver, og dryss over salt."]),
    ];

    // Returns the titler of the oppskrifter that were added
    public static async Task<List<string>> SeedAsync(AppDbContext db, AppUser eier)
    {
        var finnes = await db.Oppskrifter.Select(o => o.Tittel.ToLower()).ToListAsync();
        var nye = Oppskrifter.Where(o => !finnes.Contains(o.Tittel.ToLowerInvariant())).ToList();
        if (nye.Count == 0) return [];

        // Reuse existing butikkvarer and kategorier by name (ignoring case); create the missing ones
        var butikkvarer = (await db.Butikkvarer.ToListAsync()).ToDictionary(b => ButikkvareNavn.Normalisert(b.Navn));
        var kategorier = (await db.Kategorier.ToListAsync()).ToDictionary(k => k.Navn.ToLowerInvariant());

        foreach (var o in nye)
        {
            db.Oppskrifter.Add(new Oppskrift
            {
                Tittel = o.Tittel,
                Beskrivelse = o.Beskrivelse,
                Porsjoner = o.Porsjoner,
                ForberedelsestidMinutter = o.Forberedelse,
                TilberedningstidMinutter = o.Tilberedning,
                Steg = [.. o.Steg],
                OpprettetAvId = eier.Id,
                // Kategorier beyond the maximum of five are skipped (the oppskrift just gets fewer)
                Kategorier = o.Kategorier.Select(navn =>
                {
                    if (!kategorier.TryGetValue(navn.ToLowerInvariant(), out var kategori))
                    {
                        if (kategorier.Count >= Kategori.MaksAntall) return null;
                        // First free colour; if all eight are taken, reuse the first
                        var farge = KategoriFarger.FørsteLedige(kategorier.Values.Select(k => k.Farge)) ?? KategoriFarge.Grønnteal;
                        kategori = new Kategori { Navn = navn, Farge = farge };
                        kategorier[navn.ToLowerInvariant()] = kategori;
                    }
                    return kategori;
                }).OfType<Kategori>().ToList(),
                Ingredienser = o.Ingredienser.Select((i, index) =>
                {
                    var nøkkel = ButikkvareNavn.Normalisert(i.Navn);
                    if (!butikkvarer.TryGetValue(nøkkel, out var butikkvare))
                    {
                        butikkvare = new Butikkvare { Navn = ButikkvareNavn.Pent(i.Navn), Avdeling = i.Avdeling };
                        butikkvarer[nøkkel] = butikkvare;
                    }
                    return new Ingrediens
                    {
                        Rekkefølge = index,
                        Butikkvare = butikkvare,
                        Mengde = i.Mengde,
                        Enhet = i.Enhet,
                        Merknad = i.Merknad,
                    };
                }).ToList(),
            });
        }

        await db.SaveChangesAsync();
        return nye.Select(o => o.Tittel).ToList();
    }
}
