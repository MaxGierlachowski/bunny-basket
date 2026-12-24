import { germanName, isEnglishUnit } from './english.ts'
import { bestFood, measureGrams, pieceGrams, unitGrams } from './foods.ts'
import type { Food, Nutrients } from './types.ts'

const NUMBER = String.raw`(?:\d+[\s-]+)?\d+/\d+|\d+(?:\.\d+)?`
const LINE = new RegExp(String.raw`^(${NUMBER})(?:\s*(?:[-–]|to\b|bis\b)\s*(?:${NUMBER}))?\s*(.*)$`, 'i')
const PACK = /\(?(\d+(?:\.\d+)?)[\s-]*(kg|g|ml|oz|ounces?|lbs?|pounds?)\b\.?(?:[^()]*\))?/i
const WEIGHT = /^(kg|g|gr|gramm|oz|ounces?|lbs?|pounds?)$/i
const CONTAINER = /^(cans?|jars?|dosen?|glas|gläser|packung|pkg|pck|packages?|becher|beutel)$/i

/** "1½" -> "1 1/2", "1,5" -> "1.5", "a pinch" -> "1 pinch", "fl oz" -> "oz". */
const normalize = (line: string) =>
  line
    .replace(/[¼-¾⅐-⅞]/g, (f) => ` ${f.normalize('NFKC')}`)
    .replace(/⁄/g, '/')
    .replace(/(\d),(\d)/g, '$1.$2')
    .trim()
    .replace(/^(an?|eine?)\s+/i, '1 ')
    .replace(/\b(fl|fluid)\.?\s+(?=oz|ounce)/i, '')

/** "1 1/2" -> 1.5 */
const toNumber = (text: string) =>
  text.split(/[\s-]+/).reduce((sum, part) => {
    const [top, bottom = 1] = part.split('/').map(Number)
    return sum + top / bottom
  }, 0)

const roundGrams = (grams: number) => (Number.isFinite(grams) && grams > 0 ? Math.max(1, Math.round(grams)) : undefined)

const packGrams = (text: string) => {
  const pack = PACK.exec(text)
  return pack ? Number(pack[1]) * (unitGrams(pack[2]) ?? 1) : undefined
}

/** Without notes in brackets: "Tomaten (gehackt)" -> "Tomaten". "Zwiebel(n)" stays. */
const withoutNotes = (text: string) => text.replace(/(^|\s)\(.*?\)+/g, ' ').replace(/\s+/g, ' ').trim() || text.trim()

/**
 * "200 g Mehl" -> { grams: 200, name: "Mehl" }. "2 Eier" -> { grams: 120, name: "Eier" }. "Salz" -> { name: "Salz" }.
 * English lines get the German name: "1/4 cup honey" -> { grams: 83, name: "Honig" }. No grams means the amount is open.
 */
export function parseIngredient(line: string): { grams?: number; name: string } {
  const match = LINE.exec(normalize(line))
  if (!match) return { name: germanName(line) ?? withoutNotes(line) }
  const amount = toNumber(match[1])

  // "2 (15 oz) cans beans", "1 14-oz can tomatoes": the pack size comes first
  const packFirst = PACK.exec(match[2])?.index === 0 ? packGrams(match[2]) : undefined
  const rest = packFirst === undefined ? match[2] : match[2].replace(PACK, '').trim()

  const [first = '', ...others] = rest.split(/\s+/)
  const unit = first.replace(/[.,]$/, '')
  const hasUnit = unitGrams(unit) !== undefined && others.length > 0
  const written = (hasUnit ? others.join(' ').replace(/^of\s+/i, '') : rest).trim()
  const plain = withoutNotes(written)
  const name = germanName(plain, isEnglishUnit(unit)) ?? plain

  // "2 cans (400 g) tomatoes" is twice the pack, "1 ham (4 kg)" and "1 cup (125 g) flour" already say the whole amount
  const pack = WEIGHT.test(unit) ? undefined : (packFirst ?? packGrams(written))
  const eachPack = packFirst !== undefined || CONTAINER.test(unit) || /\b(each|je)\b/i.test(written)
  const measured = amount * ((hasUnit ? measureGrams(unit, name) : pieceGrams(name)) ?? NaN)
  const grams = roundGrams(pack === undefined ? measured : eachPack ? amount * pack : pack)
  return grams === undefined ? { name } : { grams, name }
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
