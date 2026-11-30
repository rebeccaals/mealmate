import { z } from 'zod'

// The fixed palette a kategori picks its colour from, in the order new kategorier get them.
// Each colour is used by at most one kategori. The colour values live in the frontend's index.css.
export const KATEGORI_FARGER = [
  'Grønnteal',
  'Blåteal',
  'Rosa',
  'Blå',
  'Smørgul',
  'Lilla',
  'Sjøglass',
  'Lavendel',
] as const

export const KategoriFargeSchema = z.enum(KATEGORI_FARGER)

/** A household can have at most this many kategorier (also enforced by the backend) */
export const MAKS_KATEGORIER = 5

export const KategoriSchema = z.object({
  id: z.string().uuid(),
  navn: z.string().min(1),
  farge: KategoriFargeSchema,
})

/** A kategori in the list of all kategorier (GET /kategorier) */
export const KategoriListeItemSchema = KategoriSchema.extend({
  /** How many oppskrifter use it — they lose the label if it's deleted */
  antallOppskrifter: z.number(),
})

export const KategoriRequestSchema = z.object({
  navn: z.string().min(1, 'Navn må fylles ut').max(100),
  /** Left out: a new kategori gets the first free colour; an updated one keeps its colour */
  farge: KategoriFargeSchema.optional(),
})

export type KategoriFarge = z.infer<typeof KategoriFargeSchema>
export type Kategori = z.infer<typeof KategoriSchema>
export type KategoriListeItem = z.infer<typeof KategoriListeItemSchema>
export type KategoriRequest = z.infer<typeof KategoriRequestSchema>
