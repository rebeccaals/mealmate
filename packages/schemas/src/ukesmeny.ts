import { z } from 'zod'
import { KategoriSchema } from './kategori'

// Mirrors .NET's System.DayOfWeek, which the API serializes as English names
export const DayOfWeekSchema = z.enum([
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
])

/** The kinds of meal, in the order they're shown: the ukesmeny's rows, and what an oppskrift suits */
export const MÅLTIDSTYPER = ['Frokost', 'Lunsj', 'Middag', 'Kvelds', 'Snack'] as const
export const MåltidstypeSchema = z.enum(MÅLTIDSTYPER)

export const STANDARD_PORSJONER = 2

// Replaces the whole måltid. No oppskrifter and no notat removes it (kategorier alone don't keep it).
export const SaveMåltidRequestSchema = z.object({
  porsjoner: z.number().int().min(1).max(50),
  notat: z.string().max(200).nullable(),
  oppskriftIder: z.array(z.string().uuid()),
  /** How the måltid is made; left out keeps the current ones */
  kategoriIder: z.array(z.string().uuid()).optional(),
  /** Per oppskrift with a stykk: how many the måltid gets ("2 brød"). One left out keeps its antall */
  antall: z.record(z.string().uuid(), z.number().int().min(1).max(50)).optional(),
})

// Response types — what the API returns
export const MåltidResponseSchema = z.object({
  id: z.string().uuid(),
  dag: DayOfWeekSchema,
  måltidstype: MåltidstypeSchema,
  porsjoner: z.number(),
  notat: z.string().nullable(),
  /** Added to the handleliste — the list follows changes to it */
  iHandlelisten: z.boolean(),
  oppskrifter: z.array(z.object({
    id: z.string().uuid(),
    tittel: z.string(),
    /** What the oppskrift makes: porsjoner, or of its stykk ("1 brød") */
    porsjoner: z.number(),
    stykk: z.string().nullable(),
    /** How many of its stykk this måltid gets ("2 brød"); null for one in porsjoner, which follows the måltid */
    antall: z.number().nullable(),
  })),
  /** How it's made ("Mealprep", "Fra fryseren"), sorted by name; the first one colours it */
  kategorier: z.array(KategoriSchema),
})

export const UkesmenyResponseSchema = z.object({
  ukestart: z.string().date(),
  måltider: z.array(MåltidResponseSchema),
})

export type DayOfWeek = z.infer<typeof DayOfWeekSchema>
export type Måltidstype = z.infer<typeof MåltidstypeSchema>
export type SaveMåltidRequest = z.infer<typeof SaveMåltidRequestSchema>
export type MåltidResponse = z.infer<typeof MåltidResponseSchema>
export type UkesmenyResponse = z.infer<typeof UkesmenyResponseSchema>
