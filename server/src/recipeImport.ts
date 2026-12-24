import { lookup } from 'node:dns/promises'
import { itemFromLine, type ImportedRecipe } from '../../shared/ingredients.ts'
import { chefkochId, chefkochRecipe } from './chefkoch.ts'
import { isPrivateAddress } from '@mxgi/app-kit/server'

/** Only public https addresses: the server must not be a door into our own network. */
async function assertPublic(url: URL) {
  if (url.protocol !== 'https:') throw new Error('Only https links')
  const addresses = await lookup(url.hostname, { all: true })
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new Error('Address not allowed')
}

const text = (value: unknown) =>
  String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

/** ISO 8601 duration "PT1H20M" -> 80. */
export function minutesOf(duration: unknown) {
  const match = /P(?:\d+D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(String(duration ?? ''))
  const minutes = match ? Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0) : 0
  return minutes || undefined
}

const isRecipe = (node: any) => [node?.['@type']].flat().includes('Recipe')

function findRecipe(node: any): any {
  if (!node || typeof node !== 'object') return null
  if (isRecipe(node)) return node
  for (const child of Array.isArray(node) ? node : (node['@graph'] ?? [])) {
    const found = findRecipe(child)
    if (found) return found
  }
  return null
}

function stepsOf(instructions: unknown): string[] {
  if (!instructions) return []
  if (typeof instructions === 'string') return instructions.split(/\n+|(?<=\.)\s+(?=[A-ZÄÖÜ])/).map(text).filter(Boolean)
  if (Array.isArray(instructions)) return instructions.flatMap((step: any) => (step?.itemListElement ? stepsOf(step.itemListElement) : [text(step?.text ?? step?.name ?? step)]))
  return []
}

/** Reads the schema.org Recipe that most recipe sites embed as JSON-LD. */
export function parseRecipeHtml(html: string, source: string): ImportedRecipe | null {
  for (const [, json] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let recipe
    try {
      recipe = findRecipe(JSON.parse(json))
    } catch {
      continue
    }
    if (!recipe) continue
    const image = [recipe.image].flat()[0]
    return {
      name: text(recipe.name) || 'Rezept',
      servings: Number.parseInt(String([recipe.recipeYield].flat()[0] ?? ''), 10) || 2,
      minutes: minutesOf(recipe.totalTime ?? recipe.cookTime),
      image: typeof image === 'string' ? image : image?.url,
      source,
      items: [recipe.recipeIngredient ?? recipe.ingredients ?? []].flat().map(text).filter(Boolean).map(itemFromLine),
      steps: stepsOf(recipe.recipeInstructions).filter(Boolean),
    }
  }
  return null
}

export async function importRecipe(link: string): Promise<ImportedRecipe | null> {
  const chefkoch = chefkochId(link)
  if (chefkoch) return chefkochRecipe(chefkoch)
  let url = new URL(link)
  // Follow redirects by hand, so every hop gets the same address check.
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url)
    const res = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 bunny-basket/1.0', Accept: 'text/html' }, signal: AbortSignal.timeout(10_000) })
    const next = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url)
      continue
    }
    if (!res.ok) return null
    return parseRecipeHtml((await res.text()).slice(0, 3_000_000), url.toString())
  }
  return null
}
