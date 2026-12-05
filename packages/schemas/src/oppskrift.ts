import { z } from 'zod'
import { AvdelingSchema, EnhetSchema } from './ingrediens'
import { MåltidstypeSchema } from './ukesmeny'

// One ingrediens as sent to the API. The butikkvare is given by name: an existing one is reused
// (ignoring case), otherwise it's created with `avdeling` (or Annet).
export const IngrediensRequestSchema = z.object({
  butikkvareNavn: z.string().min(1).max(100),
  avdeling: AvdelingSchema.nullable(),
  mengde: z.number().positive().nullable(),
  enhet: EnhetSchema.nullable(),
  merknad: z.string().max(200).nullable(),
})

export const OppskriftSchema = z.object({
  id: z.string().uuid().optional(),
  tittel: z.string().min(1, 'Tittel må fylles ut'),
  beskrivelse: z.string().optional(),
  /** How many it makes: porsjoner, or of `stykk` ("1 brød") */
  porsjoner: z.number().int().positive('Minst 1'),
  /** What it makes when that isn't porsjoner ("brød", "boller"); null = porsjoner */
  stykk: z.string().trim().max(30, 'Maks 30 tegn').nullable().optional(),
  forberedelsestidMinutter: z.number().int().nonnegative().optional(),
  tilberedningstidMinutter: z.number().int().nonnegative().optional(),
  ingredienser: z.array(IngrediensRequestSchema).min(1, 'Legg til minst én ingrediens'),
  steg: z.array(z.string().min(1)).min(1, 'Legg til minst ett steg'),
  /** The kinds of meal it suits: several, or none */
  måltidstyper: z.array(MåltidstypeSchema),
})

// Response types — what the API returns (different from the form/request schema above)
export const OppskriftListItemSchema = z.object({
  id: z.string().uuid(),
  tittel: z.string(),
  beskrivelse: z.string().nullable().optional(),
  porsjoner: z.number(),
  /** What it makes when that isn't porsjoner ("brød"); null = porsjoner */
  stykk: z.string().nullable(),
  forberedelsestidMinutter: z.number().nullable().optional(),
  tilberedningstidMinutter: z.number().nullable().optional(),
  måltidstyper: z.array(MåltidstypeSchema),
  /** Made at least once; false = "aldri laget før" */
  laget: z.boolean(),
  /** The first bilde's id (shown on the card), or null */
  forsidebilde: z.string().uuid().nullable(),
})

export const IngrediensResponseSchema = z.object({
  id: z.string().uuid(),
  butikkvareId: z.string().uuid(),
  navn: z.string(),
  avdeling: AvdelingSchema,
  mengde: z.number().nullable(),
  enhet: EnhetSchema.nullable(),
  merknad: z.string().nullable(),
})

export const OppskriftDetailSchema = OppskriftListItemSchema.omit({ forsidebilde: true }).extend({
  /** All bilde ids in order; fetched from /api/bilder/{id} */
  bilder: z.array(z.string().uuid()),
  steg: z.array(z.string()),
  ingredienser: z.array(IngrediensResponseSchema),
})

/** What an oppskrift makes: "4 porsjoner", "1 porsjon", "1 brød", "12 boller" */
export function formatUtbytte(antall: number, stykk: string | null | undefined): string {
  return `${antall} ${stykk || (antall === 1 ? 'porsjon' : 'porsjoner')}`
}

/**
 * How much of an oppskrift a måltid gets, in the oppskrift's own unit: the måltid's porsjoner, or the
 * whole oppskrift when it makes something other than porsjoner ("1 brød" is one brød however many eat).
 * Same rule as the backend's HandlelisteService.
 */
export function antallIMåltid(oppskrift: { porsjoner: number; stykk: string | null }, måltidPorsjoner: number): number {
  return oppskrift.stykk ? oppskrift.porsjoner : måltidPorsjoner
}

export type IngrediensRequest = z.infer<typeof IngrediensRequestSchema>
export type IngrediensResponse = z.infer<typeof IngrediensResponseSchema>
export type Oppskrift = z.infer<typeof OppskriftSchema>
export type OppskriftListItem = z.infer<typeof OppskriftListItemSchema>
export type OppskriftDetail = z.infer<typeof OppskriftDetailSchema>
