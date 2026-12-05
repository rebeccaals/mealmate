import { z } from 'zod'
import { AvdelingSchema, EnhetSchema, type Avdeling } from './ingrediens'

// ── Matlager ─────────────────────────────────────────────────────────────────

/** Where something is kept at home. Fixed, in the order the matlager shows them */
export const OPPBEVARINGER = ['Kjøleskap', 'Fryser', 'Kjøkkenskap', 'Bod'] as const
export const OppbevaringSchema = z.enum(OPPBEVARINGER)

export const LagervareSchema = z.object({
  id: z.string().uuid(),
  butikkvareId: z.string().uuid(),
  navn: z.string(),
  avdeling: AvdelingSchema,
  oppbevaring: OppbevaringSchema,
  mengde: z.number().nullable(),
  enhet: EnhetSchema.nullable(),
  /** When it was put in (ISO time); kept when it's moved */
  lagtInn: z.string(),
  /** "2026-12-10", optional */
  bestFør: z.string().nullable(),
})

export const LeggInnLagervareRequestSchema = z.object({
  butikkvareNavn: z.string().min(1).max(100),
  avdeling: AvdelingSchema.nullable(),
  oppbevaring: OppbevaringSchema,
  mengde: z.number().positive().nullable(),
  enhet: EnhetSchema.nullable(),
  bestFør: z.string().nullable(),
})

export const EndreLagervareRequestSchema = z.object({
  oppbevaring: OppbevaringSchema,
  mengde: z.number().positive().nullable(),
  enhet: EnhetSchema.nullable(),
  bestFør: z.string().nullable(),
})

/** "Legg i matlageret?" after shopping: several at once, by butikkvare */
export const LagervareFraHandlelistenSchema = z.object({
  butikkvareId: z.string().uuid(),
  oppbevaring: OppbevaringSchema,
  mengde: z.number().positive().nullable(),
  enhet: EnhetSchema.nullable(),
})

/** "Vi har laget dette": what was used up, and what's left of the rest (in the lagervare's own enhet) */
export const BrukLagervarerRequestSchema = z.object({
  bruktOpp: z.array(z.string().uuid()),
  igjen: z.array(z.object({ id: z.string().uuid(), mengde: z.number().positive() })),
})

export type BrukLagervarerRequest = z.infer<typeof BrukLagervarerRequestSchema>
export type Oppbevaring = z.infer<typeof OppbevaringSchema>
export type LagervareFraHandlelisten = z.infer<typeof LagervareFraHandlelistenSchema>
export type Lagervare = z.infer<typeof LagervareSchema>
export type LeggInnLagervareRequest = z.infer<typeof LeggInnLagervareRequestSchema>
export type EndreLagervareRequest = z.infer<typeof EndreLagervareRequestSchema>

/**
 * Where to put a bought butikkvare: where the newest lagervare of it is now, otherwise the
 * suggestion from its avdeling.
 */
export function foreslåOppbevaringFor(
  butikkvareId: string,
  avdeling: Avdeling,
  lagervarer: { butikkvareId: string; oppbevaring: Oppbevaring; lagtInn: string }[],
): Oppbevaring {
  const nyeste = lagervarer
    .filter((l) => l.butikkvareId === butikkvareId)
    .sort((a, b) => b.lagtInn.localeCompare(a.lagtInn))[0]
  return nyeste?.oppbevaring ?? foreslåOppbevaring(avdeling)
}

/**
 * Where a butikkvare from this avdeling is usually kept, as a starting suggestion: frys → fryser,
 * meieri and kjøtt og fisk → kjøleskap, everything else → kjøkkenskap.
 */
export function foreslåOppbevaring(avdeling: Avdeling | null | undefined): Oppbevaring {
  switch (avdeling) {
    case 'Frys':
      return 'Fryser'
    case 'Meieri':
    case 'KjøttOgFisk':
      return 'Kjøleskap'
    default:
      return 'Kjøkkenskap'
  }
}
