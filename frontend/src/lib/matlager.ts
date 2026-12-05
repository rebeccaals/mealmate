import type { Enhet, OppskriftDetail } from '@mealmate/schemas'

const kortDato = new Intl.DateTimeFormat('nb-NO', { day: 'numeric', month: 'short' })

// Midnight, local time, so "i dag" and "i går" follow the calendar and not 24-hour periods
function dagStart(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** How long it's been in the matlager: "lagt inn i dag", "i går", "siden 3. okt." */
export function lagtInnTekst(lagtInn: string, nå = new Date()): string {
  const dager = Math.round((dagStart(nå) - dagStart(new Date(lagtInn))) / 86400000)
  if (dager <= 0) return 'lagt inn i dag'
  if (dager === 1) return 'lagt inn i går'
  return `siden ${kortDato.format(new Date(lagtInn))}`
}

/** "2026-12-10" → "10. des." (read as a local date, not UTC midnight) */
export function formatBestFør(bestFør: string): string {
  const [år, måned, dag] = bestFør.split('-').map(Number)
  return kortDato.format(new Date(år, måned - 1, dag))
}

/** The best før date has passed (today still counts as good) */
export function erUtløpt(bestFør: string, nå = new Date()): boolean {
  const [år, måned, dag] = bestFør.split('-').map(Number)
  return new Date(år, måned - 1, dag).getTime() < dagStart(nå)
}

/** What a dish needed of one butikkvare, for "Vi har laget dette" */
export interface Behov {
  butikkvareId: string
  mengde: number | null
  enhet: Enhet | null
}

/** An oppskrift's ingredienser scaled to the porsjoner it was made for */
export function behovFra(oppskrift: OppskriftDetail, porsjoner: number): Behov[] {
  return oppskrift.ingredienser.map((i) => ({
    butikkvareId: i.butikkvareId,
    mengde: i.mengde === null ? null : (i.mengde * porsjoner) / oppskrift.porsjoner,
    enhet: i.enhet,
  }))
}
