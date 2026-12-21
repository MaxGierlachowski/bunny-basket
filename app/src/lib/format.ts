import type { Department } from '@shared/types.ts'
import { lang, t } from './i18n'

const [GROUP, DECIMAL] = lang === 'de' ? ['.', ','] : [',', '.']

/** Number format without depending on the engine's Intl data: 1.380 and 1,5 (English: 1,380 and 1.5). */
export function number(value: number, decimals = 0) {
  const [whole, fraction] = value.toFixed(decimals).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP)
  return fraction && Number(fraction) ? `${grouped}${DECIMAL}${fraction.replace(/0+$/, '')}` : grouped
}

export const kcal = (value: number) => `${number(value)} kcal`

export const grams = (value?: number) => (value ? (value >= 1000 ? `${number(value / 1000, 1)} kg` : `${value} g`) : '')

export const departmentNames: Record<Department, string> = {
  'obst-gemuese': t('Obst und Gemüse'),
  brot: t('Brot und Gebäck'),
  feinkost: t('Feinkost'),
  'fleisch-fisch': t('Fleisch und Fisch'),
  kuehlregal: t('Kühlregal'),
  eier: t('Eier'),
  trocken: t('Nudeln, Reis, Hülsenfrüchte'),
  konserven: t('Konserven und Saucen'),
  backen: t('Backen und Gewürze'),
  fruehstueck: t('Frühstück'),
  suesses: t('Süßes'),
  getraenke: t('Getränke'),
  tiefkuehl: t('Tiefkühl'),
  drogerie: t('Drogerie'),
  aktion: t('Aktionsware'),
  sonstiges: t('Sonstiges'),
}

/** "pro 100 g" or "pro 100 ml" for a food. */
export const per100Label = (food: { unit?: 'ml' }) => t('pro 100 {unit}', { unit: food.unit ?? 'g' })

/** Line under a food in lists: brand, pack size and kcal. */
export const foodMeta = (food: { brand?: string; quantity?: string; unit?: 'ml'; per100: { kcal: number } }) =>
  [food.brand, food.quantity, `${kcal(food.per100.kcal)} ${per100Label(food)}`].filter(Boolean).join(' · ')
