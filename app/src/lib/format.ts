import type { Department } from '@shared/types.ts'

/** German number format without depending on the engine's Intl data: 1.380 and 1,5. */
export function number(value: number, decimals = 0) {
  const [whole, fraction] = value.toFixed(decimals).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return fraction && Number(fraction) ? `${grouped},${fraction.replace(/0+$/, '')}` : grouped
}

export const kcal = (value: number) => `${number(value)} kcal`

export const grams = (value?: number) => (value ? (value >= 1000 ? `${number(value / 1000, 1)} kg` : `${value} g`) : '')

export const departmentNames: Record<Department, string> = {
  'obst-gemuese': 'Obst und Gemüse',
  brot: 'Brot und Gebäck',
  feinkost: 'Feinkost',
  'fleisch-fisch': 'Fleisch und Fisch',
  kuehlregal: 'Kühlregal',
  eier: 'Eier',
  trocken: 'Nudeln, Reis, Hülsenfrüchte',
  konserven: 'Konserven und Saucen',
  backen: 'Backen und Gewürze',
  fruehstueck: 'Frühstück',
  suesses: 'Süßes',
  getraenke: 'Getränke',
  tiefkuehl: 'Tiefkühl',
  drogerie: 'Drogerie',
  aktion: 'Aktionsware',
  sonstiges: 'Sonstiges',
}

/** "pro 100 g" or "pro 100 ml" for a food. */
export const per100Label = (food: { unit?: 'ml' }) => `pro 100 ${food.unit ?? 'g'}`

/** Line under a food in lists: brand, pack size and kcal. */
export const foodMeta = (food: { brand?: string; quantity?: string; unit?: 'ml'; per100: { kcal: number } }) =>
  [food.brand, food.quantity, `${kcal(food.per100.kcal)} ${per100Label(food)}`].filter(Boolean).join(' · ')
