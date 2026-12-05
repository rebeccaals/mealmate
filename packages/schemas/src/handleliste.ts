import { z } from 'zod'
import { AvdelingSchema, EnhetSchema, formatMengde, type Enhet } from './ingrediens'
import { DayOfWeekSchema, MåltidstypeSchema } from './ukesmeny'

// ── API-typer ────────────────────────────────────────────────────────────────

export const KildeTypeSchema = z.enum(['Måltid', 'Oppskrift', 'Manuell'])

export const KildeSchema = z.object({
  id: z.string().uuid(),
  type: KildeTypeSchema,
  mengde: z.number().nullable(),
  enhet: EnhetSchema.nullable(),
  måltidId: z.string().uuid().nullable(),
  ukestart: z.string().nullable(),
  dag: DayOfWeekSchema.nullable(),
  måltidstype: MåltidstypeSchema.nullable(),
  oppskriftId: z.string().uuid().nullable(),
  oppskriftTittel: z.string().nullable(),
  lagtTilAv: z.string().nullable(),
})

/** An amount on its own, e.g. one har hjemme amount. Both null = "har alt" for what has no amount ("salt") */
export const MengdeSchema = z.object({
  mengde: z.number().nullable(),
  enhet: EnhetSchema.nullable(),
})

export const VareSchema = z.object({
  id: z.string().uuid(),
  butikkvareId: z.string().uuid(),
  navn: z.string(),
  avdeling: AvdelingSchema,
  avkrysset: z.boolean(),
  /** Done with in the store without getting it; never avkrysset at the same time */
  ikkeFunnet: z.boolean(),
  /** The amount as shown when it was checked off, e.g. "500 g" */
  kjøptMengde: z.string().nullable(),
  avkryssetAv: z.string().nullable(),
  kilder: z.array(KildeSchema),
  /** What the household already has at home (empty = not marked); subtracted from the need */
  harHjemme: z.array(MengdeSchema),
})

export const HandlelisteSchema = z.object({
  avdelingsrekkefølge: z.array(AvdelingSchema),
  varer: z.array(VareSchema),
})

export const LeggTilVareRequestSchema = z.object({
  butikkvareNavn: z.string().min(1).max(100),
  avdeling: AvdelingSchema.nullable(),
  mengde: z.number().positive().nullable(),
  enhet: EnhetSchema.nullable(),
})

export type KildeType = z.infer<typeof KildeTypeSchema>
export type Kilde = z.infer<typeof KildeSchema>
export type Mengde = z.infer<typeof MengdeSchema>
export type Vare = z.infer<typeof VareSchema>
export type Handleliste = z.infer<typeof HandlelisteSchema>
export type LeggTilVareRequest = z.infer<typeof LeggTilVareRequestSchema>

// ── Summering ────────────────────────────────────────────────────────────────

// Enheter that can be converted into each other, with their size in the group's base unit
const GRUPPER: { navn: string; enheter: Partial<Record<Enhet, number>> }[] = [
  { navn: 'vekt', enheter: { g: 1, kg: 1000 } },
  { navn: 'volum', enheter: { ml: 1, dl: 100, l: 1000 } },
  { navn: 'skje', enheter: { ts: 1, ss: 3 } },
]

// The order parts are shown in: "250 g + 1 l + 2 stk + 3 ss"
const VISNINGSREKKEFØLGE = ['vekt', 'volum', 'stk', 'fedd', 'pakke', 'boks', 'skje', 'klype']

function gruppeFor(enhet: Enhet): string {
  return GRUPPER.find((g) => enhet in g.enheter)?.navn ?? enhet
}

// The unit amounts are kept in when converted within a group
const GRUNNENHET: Record<string, Enhet> = { vekt: 'g', volum: 'ml', skje: 'ts' }
const grunnenhet = (gruppe: string): Enhet => GRUNNENHET[gruppe] ?? (gruppe as Enhet)

type MengdeLike = { mengde: number | null; enhet: Enhet | null }

// Sums per group in the group's base unit, and whether anything had no amount ("salt")
function perGruppe(mengder: MengdeLike[]): { summer: Map<string, number>; utenMengde: boolean } {
  const summer = new Map<string, number>()
  let utenMengde = false
  for (const m of mengder) {
    if (m.mengde === null || m.enhet === null) {
      utenMengde = true
      continue
    }
    const gruppe = gruppeFor(m.enhet)
    const iGrunnenhet = m.mengde * (GRUPPER.find((g) => g.navn === gruppe)?.enheter[m.enhet] ?? 1)
    summer.set(gruppe, (summer.get(gruppe) ?? 0) + iGrunnenhet)
  }
  return { summer, utenMengde }
}

function formatGruppe(gruppe: string, sum: number): string {
  switch (gruppe) {
    case 'vekt':
      return sum >= 1000 ? `${formatMengde(sum / 1000)} kg` : `${formatMengde(sum)} g`
    case 'volum':
      if (sum >= 1000) return `${formatMengde(sum / 1000)} l`
      if (sum >= 100) return `${formatMengde(sum / 100)} dl`
      return `${formatMengde(sum)} ml`
    case 'skje':
      // Whole spoonfuls as ss, otherwise ts: 6 ts → "2 ss", 4 ts → "4 ts"
      return sum % 3 === 0 ? `${formatMengde(sum / 3)} ss` : `${formatMengde(sum)} ts`
    default:
      return `${formatMengde(sum)} ${gruppe}`
  }
}

/**
 * The total of some kilder as one readable string, converting within weight, volume and spoons:
 * [200 g, 0,3 kg, 2 ss] → "500 g + 2 ss". Kilder without an amount ("salt") add nothing; if no
 * kilde has an amount, the result is "".
 */
export function summerMengder(kilder: MengdeLike[]): string {
  const { summer } = perGruppe(kilder)
  return VISNINGSREKKEFØLGE
    .filter((g) => summer.has(g))
    .map((g) => formatGruppe(g, summer.get(g)!))
    .join(' + ')
}

// ── Har hjemme ───────────────────────────────────────────────────────────────

type MedBehov = { kilder: MengdeLike[]; harHjemme?: MengdeLike[] }

/**
 * What's left to buy: the need minus har hjemme, per kind of enhet. `utenMengde` is true when
 * something without an amount ("salt") is needed and not marked as at home.
 */
export function restMengder(vare: MedBehov): { mengder: MengdeLike[]; utenMengde: boolean } {
  const behov = perGruppe(vare.kilder)
  const hjemme = perGruppe(vare.harHjemme ?? [])
  const mengder = [...behov.summer].flatMap(([gruppe, sum]) => {
    const rest = sum - (hjemme.summer.get(gruppe) ?? 0)
    return rest > 1e-9 ? [{ mengde: rest, enhet: grunnenhet(gruppe) }] : []
  })
  return { mengder, utenMengde: behov.utenMengde && !hjemme.utenMengde }
}

/** What to buy of the vare now, as shown on the list (the need minus what's at home) */
export function vareMengde(vare: MedBehov): string {
  return summerMengder(restMengder(vare).mengder)
}

/** The whole need, ignoring har hjemme: "trengs 800 g" */
export function behovMengde(vare: MedBehov): string {
  return summerMengder(vare.kilder)
}

/** The household has all of it at home: nothing left to buy, so it's shown in "Har hjemme" */
export function erHeltHjemme(vare: MedBehov): boolean {
  if (!vare.harHjemme?.length) return false
  const rest = restMengder(vare)
  return rest.mengder.length === 0 && !rest.utenMengde
}

/**
 * "Har alt hjemme": the need as it is now, one amount per kind of enhet (plus one without an amount
 * if something has none). Stored like this, a need that grows later comes back with the difference.
 */
export function harAltHjemme(kilder: MengdeLike[]): MengdeLike[] {
  const { summer, utenMengde } = perGruppe(kilder)
  const mengder: MengdeLike[] = [...summer].map(([gruppe, sum]) => ({ mengde: sum, enhet: grunnenhet(gruppe) }))
  return utenMengde ? [...mengder, { mengde: null, enhet: null }] : mengder
}

function stegFor(gruppe: string, sum: number): number {
  if (gruppe === 'vekt' || gruppe === 'volum') return sum >= 1000 ? 100 : 50
  return 1
}

/**
 * The − / + for "Har noe": only when the need is one kind of enhet with room for at least one step
 * below it. `har` is the current amount at home, or half the need to start from. In base units (g, ml, ts).
 */
export function harNoeSkala(
  vare: MedBehov,
  /** Where to start when nothing is marked yet, e.g. the matlager's amount (base units); default half the need */
  start?: number,
): { enhet: Enhet; steg: number; min: number; maks: number; har: number } | null {
  const behov = perGruppe(vare.kilder)
  if (behov.summer.size !== 1) return null
  const [gruppe, sum] = [...behov.summer][0]
  const steg = stegFor(gruppe, sum)
  const maks = sum - steg
  if (maks < steg) return null
  const nå = perGruppe(vare.harHjemme ?? []).summer.get(gruppe)
  const utgangspunkt = start ?? Math.round(sum / 2 / steg) * steg
  const har = nå !== undefined && nå < sum ? nå : Math.min(maks, Math.max(steg, utgangspunkt))
  return { enhet: grunnenhet(gruppe), steg, min: steg, maks, har }
}

/**
 * What was bought of an avkrysset vare, as one amount for the matlager: what was left to buy when
 * it's one kind of enhet, otherwise no amount. Also no amount if the need has changed since it was
 * bought, since then the current numbers aren't what was bought.
 */
export function kjøptSomMengde(vare: Pick<Vare, 'avkrysset' | 'kjøptMengde'> & MedBehov): MengdeLike {
  const rest = restMengder(vare)
  if (harAvvik(vare) || rest.mengder.length !== 1) return { mengde: null, enhet: null }
  return rest.mengder[0]
}

// ── The matlager on the handleliste ──────────────────────────────────────────

type MedOppbevaring = { oppbevaring: string; mengde: number | null; enhet: Enhet | null }

/**
 * Where the household has a vare, for the 🏠 line: "fryser (2), kjøleskap". Several lagervarer in
 * one oppbevaring are counted; the order is the matlager's (kjøleskap, fryser, kjøkkenskap, bod).
 */
export function matlagerHint(lagervarer: MedOppbevaring[], rekkefølge: readonly string[]): string {
  return rekkefølge
    .map((o) => ({ o, antall: lagervarer.filter((l) => l.oppbevaring === o).length }))
    .filter(({ antall }) => antall > 0)
    .map(({ o, antall }) => `${o.toLowerCase()}${antall > 1 ? ` (${antall})` : ''}`)
    .join(', ')
}

/**
 * What the matlager suggests for "Har dere … hjemme?" — never applied until tapped:
 * - "alt" when the matlager has at least what's needed of every kind of enhet,
 * - "noe" with the matlager's amount (base units) when the need is one kind of enhet and there's less,
 * - null when the amounts are unknown or can't be compared ("1 pakke" vs 800 g).
 */
export function matlagerForslag(vare: MedBehov, lagervarer: MedOppbevaring[]): { type: 'alt' } | { type: 'noe'; mengde: number } | null {
  if (lagervarer.length === 0) return null
  const behov = perGruppe(vare.kilder)
  const hjemme = perGruppe(lagervarer)
  if (behov.summer.size === 0) return behov.utenMengde ? { type: 'alt' } : null
  const dekket = [...behov.summer].every(([gruppe, sum]) => (hjemme.summer.get(gruppe) ?? 0) >= sum - 1e-9)
  if (dekket) return { type: 'alt' }
  if (behov.summer.size !== 1) return null
  const [gruppe] = [...behov.summer][0]
  const har = hjemme.summer.get(gruppe)
  return har !== undefined && har > 0 ? { type: 'noe', mengde: har } : null
}

// ── Vi har laget dette ───────────────────────────────────────────────────────

type Behov = { butikkvareId: string; mengde: number | null; enhet: Enhet | null }
type LagervareLike = { id: string; butikkvareId: string; mengde: number | null; enhet: Enhet | null; lagtInn: string }

/**
 * "Vi har laget dette": for each lagervare of a butikkvare the dish needed, whether it's suggested
 * as used up, and what's left of it (in its own enhet) otherwise. The oldest is used first. A
 * lagervare is only suggested as used up when the dish needed all of it and the amounts can be
 * compared; otherwise it's left as it is, so nothing goes that the household hasn't seen.
 */
export function foreslåBruk<L extends LagervareLike>(behov: Behov[], lagervarer: L[]): { lagervare: L; bruktOpp: boolean; igjen: number | null }[] {
  const rest = new Map<string, Map<string, number>>()
  for (const id of new Set(behov.map((b) => b.butikkvareId)))
    rest.set(id, perGruppe(behov.filter((b) => b.butikkvareId === id)).summer)

  return lagervarer
    .filter((l) => rest.has(l.butikkvareId))
    .sort((a, b) => a.lagtInn.localeCompare(b.lagtInn))
    .map((lagervare) => {
      if (lagervare.mengde === null || lagervare.enhet === null) return { lagervare, bruktOpp: false, igjen: null }
      const summer = rest.get(lagervare.butikkvareId)!
      const gruppe = gruppeFor(lagervare.enhet)
      const faktor = GRUPPER.find((g) => g.navn === gruppe)?.enheter[lagervare.enhet] ?? 1
      const har = lagervare.mengde * faktor
      const trengs = summer.get(gruppe) ?? 0
      if (trengs <= 1e-9) return { lagervare, bruktOpp: false, igjen: lagervare.mengde }
      if (har <= trengs + 1e-9) {
        summer.set(gruppe, trengs - har)
        return { lagervare, bruktOpp: true, igjen: null }
      }
      summer.set(gruppe, 0)
      return { lagervare, bruktOpp: false, igjen: Math.round(((har - trengs) / faktor) * 100) / 100 }
    })
}

/** An avkrysset vare whose need has changed since it was bought (or that nothing needs any more) */
export function harAvvik(vare: Pick<Vare, 'avkrysset' | 'kjøptMengde'> & MedBehov): boolean {
  if (!vare.avkrysset) return false
  if (vare.kilder.length === 0) return true
  return vareMengde(vare) !== (vare.kjøptMengde ?? '')
}
