import { bestFood, pieceGrams, unitGrams } from './foods.ts'
import type { Food, Nutrients } from './types.ts'

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 }

/** "200 g Mehl" -> { grams: 200, name: "Mehl" }. "2 Eier" -> { grams: 120, name: "Eier" }. "Salz" -> { name: "Salz" }. */
export function parseIngredient(line: string): { grams?: number; name: string } {
  const text = line.replace(/[½¼¾⅓⅔]/g, (f) => ` ${FRACTIONS[f]}`).replace(/(\d),(\d)/g, '$1.$2').trim()
  const match = /^(\d+(?:\.\d+)?)(?:\s*[-–]\s*\d+(?:\.\d+)?)?\s*(.*)$/.exec(text)
  if (!match) return { name: line.trim() }
  const amount = Number(match[1])
  const [first = '', ...rest] = match[2].split(/\s+/)
  const unit = unitGrams(first.replace(/\.$/, ''))
  if (unit !== undefined && rest.length) return { grams: Math.max(1, Math.round(amount * unit)), name: rest.join(' ') }
  const name = match[2].trim()
  const piece = pieceGrams(name)
  return piece === undefined ? { name } : { grams: Math.max(1, Math.round(amount * piece)), name }
}

/** The food that fits an ingredient name best: the household's own foods first, then the BLS. */
export function matchFood(name: string, own: Iterable<Food> = []) {
  return bestFood(name, own)
}

/** One ingredient line of an imported recipe: the text as written, the food name and the amount in grams if known. */
export type ImportItem = { text: string; name: string; grams?: number; bls?: string }

/** A recipe read from a recipe site or Chefkoch, before the person saves it. */
export type ImportedRecipe = {
  name: string
  servings: number
  minutes?: number
  image?: string
  source: string
  items: ImportItem[]
  steps: string[]
  nutrition?: Nutrients
  rating?: number
}

/** A recipe in the Entdecken list. kcal per portion. */
export type RecipePreview = { id: string; name: string; image?: string; minutes?: number; kcal?: number; rating?: number; votes?: number }

export const itemFromLine = (line: string): ImportItem => ({ text: line, ...parseIngredient(line) })
