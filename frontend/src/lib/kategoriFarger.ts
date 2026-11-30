import type { KategoriFarge } from '@mealmate/schemas'

// For each colour in the kategori palette: the name shown to the user and the Tailwind classes
// for background + readable text colour (the values live in index.css). The class names are
// written out in full so Tailwind can find them — building them from a variable wouldn't work.
export const KATEGORI_FARGER: Record<KategoriFarge, { navn: string; className: string }> = {
  Grønnteal: { navn: 'Grønn-teal', className: 'bg-kategori-gronnteal text-kategori-gronnteal-foreground' },
  Blåteal: { navn: 'Blå-teal', className: 'bg-kategori-blateal text-kategori-blateal-foreground' },
  Rosa: { navn: 'Rosa', className: 'bg-kategori-rosa text-kategori-rosa-foreground' },
  Blå: { navn: 'Blå', className: 'bg-kategori-bla text-kategori-bla-foreground' },
  Smørgul: { navn: 'Smørgul', className: 'bg-kategori-gul text-kategori-gul-foreground' },
  Lilla: { navn: 'Lilla', className: 'bg-kategori-lilla text-kategori-lilla-foreground' },
  Sjøglass: { navn: 'Sjøglass', className: 'bg-kategori-sjoglass text-kategori-sjoglass-foreground' },
  Lavendel: { navn: 'Lavendel', className: 'bg-kategori-lavendel text-kategori-lavendel-foreground' },
}

export type { KategoriFarge }
