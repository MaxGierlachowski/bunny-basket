import type { Food } from './types.ts'

/** Grams per unit. Pieces have no fixed weight and stay unknown. */
const UNITS: Record<string, number> = { g: 1, gr: 1, gramm: 1, kg: 1000, ml: 1, l: 1000, el: 15, tl: 5, essloeffel: 15, teeloeffel: 5, prise: 1, tasse: 240, cup: 240, becher: 250, dose: 400, pkg: 250, packung: 250 }

const simplify = (text: string) =>
  text.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3 }

/** "200 g Mehl" -> { grams: 200, name: "Mehl" }. "2 Eier" -> { grams: undefined, name: "Eier" }. */
export function parseIngredient(line: string): { grams?: number; name: string } {
  const text = line.replace(/[½¼¾⅓]/g, (f) => ` ${FRACTIONS[f]}`).replace(/(\d),(\d)/g, '$1.$2').trim()
  const match = /^(\d+(?:\.\d+)?)(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*([a-zA-ZäöüÄÖÜß.]+)?\s+(.*)$/.exec(text)
  if (!match) return { name: line.trim() }
  const [, amount, rawUnit = '', rest] = match
  const factor = UNITS[simplify(rawUnit).replace(/ /g, '')]
  if (factor) return { grams: Math.round(Number(amount) * factor), name: rest.trim() }
  return { name: `${rawUnit} ${rest}`.trim() }
}

/** The food whose name fits best (all words of the shorter name appear in the other), or undefined. */
export function matchFood(name: string, foods: Iterable<Food>) {
  const words = simplify(name).split(' ').filter((w) => w.length > 2)
  let best: { food: Food; score: number } | undefined
  for (const food of foods) {
    const target = simplify(food.name)
    const score = words.filter((w) => target.includes(w) || target.includes(w.replace(/(en|n|e|s)$/, ''))).length
    if (score > 0 && (!best || score > best.score)) best = { food, score }
  }
  return best?.food
}
