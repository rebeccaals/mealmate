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

export const VareSchema = z.object({
  id: z.string().uuid(),
  butikkvareId: z.string().uuid(),
  navn: z.string(),
  avdeling: AvdelingSchema,
  avkrysset: z.boolean(),
  /** The amount as shown when it was checked off, e.g. "500 g" */
  kjøptMengde: z.string().nullable(),
  avkryssetAv: z.string().nullable(),
  kilder: z.array(KildeSchema),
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
export function summerMengder(kilder: { mengde: number | null; enhet: Enhet | null }[]): string {
  const summer = new Map<string, number>()
  for (const k of kilder) {
    if (k.mengde === null || k.enhet === null) continue
    const gruppe = gruppeFor(k.enhet)
    const iGrunnenhet = k.mengde * (GRUPPER.find((g) => g.navn === gruppe)?.enheter[k.enhet] ?? 1)
    summer.set(gruppe, (summer.get(gruppe) ?? 0) + iGrunnenhet)
  }
  return VISNINGSREKKEFØLGE
    .filter((g) => summer.has(g))
    .map((g) => formatGruppe(g, summer.get(g)!))
    .join(' + ')
}

/** What the vare needs now, as shown on the list */
export function vareMengde(vare: Pick<Vare, 'kilder'>): string {
  return summerMengder(vare.kilder)
}

/** An avkrysset vare whose need has changed since it was bought (or that nothing needs any more) */
export function harAvvik(vare: Pick<Vare, 'avkrysset' | 'kjøptMengde' | 'kilder'>): boolean {
  if (!vare.avkrysset) return false
  if (vare.kilder.length === 0) return true
  return vareMengde(vare) !== (vare.kjøptMengde ?? '')
}
