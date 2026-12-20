import type { LabelValues } from './buddy.ts'

/** First number in a text like "11,0 g" or "1.046 kJ / 250 kcal"; with a unit, the number right before it. */
export function numberIn(value: unknown, unit?: string) {
  if (typeof value === 'number') return Math.max(0, value)
  const text = String(value ?? '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2') // "1.046 kJ"
  const withUnit = unit && new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${unit}`, 'i').exec(text)
  const match = withUnit || /(\d+(?:[.,]\d+)?)/.exec(text)
  return match ? Number(match[1].replace(',', '.')) : 0
}

/** Rows of a nutrition table in the order the EU label prescribes. Only the ones we keep have a key. */
const ROWS: { key?: 'protein' | 'carbs' | 'fat'; pattern: RegExp }[] = [
  { pattern: /davon|ges[äa]ttigt|zucker|sugar|saturat/i },
  { key: 'fat', pattern: /^\W*(fett|fat|lipid)/i },
  { key: 'carbs', pattern: /kohlenhydr|carbohydr/i },
  { key: 'protein', pattern: /eiwei|protein/i },
  { pattern: /ballast|fib(re|er)|salz|salt/i },
]

const rowOf = (line: string) => ROWS.find((row) => row.pattern.test(line))
const GRAMS = /\d+(?:[.,]\d+)?\s*g\b/i

/**
 * Reads a nutrition table from on-device text recognition. The recogniser returns either whole rows
 * ("Fett 0,2 g") or the label column and the value column as separate blocks; both work. Values per 100 g
 * come first on EU labels, so the first value of a row wins. Null when nothing was found.
 */
export function parseLabelText(blocks: string[]): LabelValues | null {
  const lines = blocks.flatMap((block) => block.split('\n')).map((line) => line.trim()).filter(Boolean)
  const all = lines.join('\n')
  const kcal = numberIn(/(\d[\d.,]*)\s*kcal/i.exec(all)?.[0] ?? '', 'kcal')
  const label: LabelValues = { unit: /100\s*ml/i.test(all) ? 'ml' : 'g', kcal, protein: 0, carbs: 0, fat: 0 }

  const pending: (typeof ROWS)[number][] = []
  for (const line of lines) {
    const row = rowOf(line)
    if (row && GRAMS.test(line)) {
      if (row.key && !label[row.key]) label[row.key] = numberIn(line, 'g')
    } else if (row) pending.push(row)
    else if (GRAMS.test(line) && !/k(j|cal)|pro|per|je|portion/i.test(line) && pending.length) {
      const next = pending.shift()!
      if (next.key && !label[next.key]) label[next.key] = numberIn(line, 'g')
    }
  }
  return label.kcal || label.protein || label.carbs || label.fat ? label : null
}
