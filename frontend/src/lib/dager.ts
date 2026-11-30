import type { DayOfWeek } from '@mealmate/schemas'

// The API sends .NET's English day names; this is how they're shown
export const DAGNAVN: Record<DayOfWeek, string> = {
  Monday: 'Mandag',
  Tuesday: 'Tirsdag',
  Wednesday: 'Onsdag',
  Thursday: 'Torsdag',
  Friday: 'Fredag',
  Saturday: 'Lørdag',
  Sunday: 'Søndag',
}

/** ISO week number (as on Norwegian calendars) of a "YYYY-MM-DD" date */
export function ukenummer(dato: string): number {
  const [år, måned, dag] = dato.split('-').map(Number)
  const d = new Date(Date.UTC(år, måned - 1, dag))
  // Move to the Thursday of the same week; that Thursday's year owns the week
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7))
  const årStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  return Math.ceil(((d.getTime() - årStart.getTime()) / 86400000 + 1) / 7)
}
