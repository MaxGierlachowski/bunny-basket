import type { MealSlot } from '@shared/types.ts'

const pad = (n: number) => String(n).padStart(2, '0')

/** Local calendar day as YYYY-MM-DD. */
export const dayKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export const today = () => dayKey()

export function addDays(day: string, days: number) {
  const [y, m, d] = day.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + days))
}

const fromKey = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag']
export const MONTHS = ['Jänner', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']
const MONTHS_SHORT = ['Jän', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez']

/** "Freitag, 18. Dezember" */
export function longDate(day: string) {
  const date = fromKey(day)
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}`
}

/** "Fr" and "18. Dez" */
export function shortDay(day: string) {
  const date = fromKey(day)
  return { weekday: WEEKDAYS[date.getDay()].slice(0, 2), date: `${date.getDate()}. ${MONTHS_SHORT[date.getMonth()]}` }
}

/** Heute, Morgen or the weekday name. */
export function relativeDay(day: string) {
  if (day === today()) return 'Heute'
  if (day === addDays(today(), 1)) return 'Morgen'
  if (day === addDays(today(), -1)) return 'Gestern'
  return WEEKDAYS[fromKey(day).getDay()]
}

export const SLOTS: MealSlot[] = ['fruehstueck', 'mittag', 'abend', 'snack']
export const slotNames: Record<MealSlot, string> = { fruehstueck: 'Frühstück', mittag: 'Mittag', abend: 'Abend', snack: 'Snack' }

/** The slot that fits the time of day, for logging. */
export function slotNow(hour = new Date().getHours()): MealSlot {
  if (hour < 10) return 'fruehstueck'
  if (hour < 15) return 'mittag'
  if (hour < 17) return 'snack'
  return 'abend'
}
