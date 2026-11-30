// The fixed palette a kategori picks its colour from. Each colour has a
// background and a text colour with readable contrast; the values live in
// index.css. Class names are written out in full so Tailwind can find them.

export const KATEGORI_FARGER = {
  gronnteal: { navn: 'Grønn-teal', className: 'bg-kategori-gronnteal text-kategori-gronnteal-foreground' },
  blateal: { navn: 'Blå-teal', className: 'bg-kategori-blateal text-kategori-blateal-foreground' },
  rosa: { navn: 'Rosa', className: 'bg-kategori-rosa text-kategori-rosa-foreground' },
  bla: { navn: 'Blå', className: 'bg-kategori-bla text-kategori-bla-foreground' },
  gul: { navn: 'Smørgul', className: 'bg-kategori-gul text-kategori-gul-foreground' },
  lilla: { navn: 'Lilla', className: 'bg-kategori-lilla text-kategori-lilla-foreground' },
  sjoglass: { navn: 'Sjøglass', className: 'bg-kategori-sjoglass text-kategori-sjoglass-foreground' },
  lavendel: { navn: 'Lavendel', className: 'bg-kategori-lavendel text-kategori-lavendel-foreground' },
} as const

export type KategoriFarge = keyof typeof KATEGORI_FARGER

// Order used to hand out colours until a kategori stores its own (step 11e)
const REKKEFØLGE: KategoriFarge[] = ['gronnteal', 'blateal', 'rosa', 'bla', 'gul', 'lilla', 'sjoglass', 'lavendel']

/** Temporary: a kategori's colour from its position in the list of all kategorier. */
export function fargeEtterPlass(id: string, alleIder: string[]): KategoriFarge {
  const plass = alleIder.indexOf(id)
  return REKKEFØLGE[(plass < 0 ? 0 : plass) % REKKEFØLGE.length]
}
