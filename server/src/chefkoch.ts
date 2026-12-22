import { gramsFor } from '../../shared/foods.ts'
import type { ImportItem, ImportedRecipe, RecipePreview } from '../../shared/ingredients.ts'

/**
 * Chefkoch's app API (no key needed). Search gives the Entdecken list, a recipe comes with amounts, units,
 * BLS keys for most ingredients and nutrients per portion.
 */
const API = 'https://api.chefkoch.de/v2/recipes'
const HEADERS = { 'User-Agent': 'bunny-basket/1.0', Accept: 'application/json' }

async function getJson(url: string) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10_000) })
  return res.ok ? ((await res.json()) as any) : null
}

const image = (template: unknown, format = 'crop-960x720') => (typeof template === 'string' && template ? template.replace('<format>', format) : undefined)

const nutrition = (n: any) =>
  n?.kCalories ? { kcal: Math.round(n.kCalories), protein: Math.round(n.proteinContent ?? 0), carbs: Math.round(n.carbohydrateContent ?? 0), fat: Math.round(n.fatContent ?? 0) } : undefined

const minutes = (r: any) => r.totalTime || (r.preparationTime ?? 0) + (r.cookingTime ?? 0) || undefined

/** Recipe id from a chefkoch.de link, e.g. https://www.chefkoch.de/rezepte/4317201720168008/Salat.html */
export const chefkochId = (link: string) => /^https:\/\/(www\.)?chefkoch\.de\/rezepte\/(\d+)/.exec(link)?.[2]

/** Popular recipes, or recipes for a search. Recipes without a picture are left out, the list is a picture list. */
export async function discover(query = '', offset = 0): Promise<RecipePreview[]> {
  const params = new URLSearchParams({ query, limit: '20', offset: String(offset), orderBy: query ? '2' : '0' })
  const data = await getJson(`${API}?${params}`)
  return (data?.results ?? [])
    .map(({ recipe: r }: any) => ({
      id: String(r.id),
      name: String(r.title ?? ''),
      image: image(r.previewImageUrlTemplate, 'crop-480x360'),
      minutes: minutes(r),
      kcal: nutrition(r.nutrition)?.kcal,
      rating: r.rating?.rating ? Math.round(r.rating.rating * 10) / 10 : undefined,
      votes: r.rating?.numVotes,
    }))
    .filter((r: RecipePreview) => r.name && r.image)
}

const UNKNOWN_AMOUNT = 5 // "etwas Salz", "n. B.": a pinch, not 100 g

export function itemOf(i: any): ImportItem {
  const amount = Number(i.amount) || 0
  const unit = String(i.unit ?? '').trim()
  const name = String(i.name ?? '').trim()
  const usage = String(i.usageInfo ?? '').trim()
  const text = [amount ? String(amount).replace('.', ',') : '', unit, usage.startsWith(',') || !usage ? name + usage : `${name} ${usage}`].filter(Boolean).join(' ')
  // "1 Pck. Spätzle (400 g)": the pack size says it better than any guess
  const pack = /\((\d+(?:[.,]\d+)?)\s*(g|ml)\)/.exec(usage)
  const grams = !amount ? UNKNOWN_AMOUNT : pack ? amount * Number(pack[1].replace(',', '.')) : gramsFor(amount, unit, name)
  return { text, name, ...(grams !== undefined && { grams }), ...(i.blsKey && { bls: String(i.blsKey) }) }
}

/** Steps from Chefkoch's instructions: paragraphs, long ones split into sentences. */
export function stepsOf(instructions: unknown) {
  return String(instructions ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

export async function chefkochRecipe(id: string): Promise<ImportedRecipe | null> {
  if (!/^\d{1,20}$/.test(id)) return null
  const r = await getJson(`${API}/${id}`)
  if (!r?.title) return null
  return {
    name: String(r.title),
    servings: Number(r.servings) || 2,
    minutes: minutes(r),
    image: image(r.previewImageUrlTemplate),
    source: String(r.siteUrl ?? `https://www.chefkoch.de/rezepte/${id}`),
    items: (r.ingredientGroups ?? []).flatMap((g: any) => g.ingredients ?? []).map(itemOf).filter((i: ImportItem) => i.name && !/^wasser\b/i.test(i.name)),
    steps: stepsOf(r.instructions),
    nutrition: nutrition(r.nutrition),
    rating: r.rating?.rating ? Math.round(r.rating.rating * 10) / 10 : undefined,
  }
}
