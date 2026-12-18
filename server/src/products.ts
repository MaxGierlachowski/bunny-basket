import type { Department, Food } from '../../shared/types.ts'

/** Open Food Facts lookups. Their rules ask for a descriptive User-Agent. */
const HEADERS = { 'User-Agent': 'BunnyBasket/1.0 (nutrition app)', Accept: 'application/json' }
const FIELDS = 'code,product_name,product_name_de,brands,nutriments,categories_tags'

type OffProduct = {
  code?: string
  product_name?: string
  product_name_de?: string
  brands?: string | string[]
  nutriments?: Record<string, number | string | undefined>
  categories_tags?: string[]
}

/** First matching category word decides the supermarket department. */
const DEPARTMENTS: [RegExp, Department][] = [
  [/fruit|vegetable|obst|gemuese|salad/, 'obst-gemuese'],
  [/bread|brot|bakery|gebaeck/, 'brot'],
  [/frozen|tiefkuehl/, 'tiefkuehl'],
  [/yogurt|yoghurt|dairy|milk|cheese|kaese|butter|cream|skyr|quark/, 'kuehlregal'],
  [/egg/, 'eier'],
  [/meat|fish|poultry|sausage|wurst|fleisch/, 'fleisch-fisch'],
  [/canned|konserve/, 'konserven'],
  [/pasta|rice|cereal-grain|legume|flour|nudel|reis/, 'trocken'],
  [/breakfast-cereal|muesli|jam|spread|honey/, 'fruehstueck'],
  [/chocolate|sweet|snack|biscuit|candy|confectioner/, 'suesses'],
  [/beverage|drink|juice|water/, 'getraenke'],
  [/baking|sugar|backen/, 'backen'],
]

export function departmentOf(categories: string[] = []) {
  const text = categories.join(' ')
  return DEPARTMENTS.find(([pattern]) => pattern.test(text))?.[1] ?? 'sonstiges'
}

const num = (value: unknown) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n * 10) / 10 : 0
}

export function toFood(p: OffProduct): Food | null {
  const name = (p.product_name_de || p.product_name || '').trim()
  if (!p.code || !name) return null
  const n = p.nutriments ?? {}
  const brand = (Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0])?.trim()
  return {
    id: `off:${p.code}`,
    name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name} (${brand})` : name,
    barcode: p.code,
    department: departmentOf(p.categories_tags),
    per100: {
      kcal: num(n['energy-kcal_100g'] ?? Number(n['energy_100g'] ?? 0) / 4.184),
      protein: num(n['proteins_100g']),
      carbs: num(n['carbohydrates_100g']),
      fat: num(n['fat_100g']),
    },
  }
}

async function getJson(url: string) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(10_000) })
  if (!res.ok) return null
  return (await res.json()) as any
}

export async function productByBarcode(code: string) {
  const data = await getJson(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`)
  return data?.product ? toFood({ ...data.product, code }) : null
}

export async function searchProducts(query: string) {
  const params = new URLSearchParams({ q: query, page_size: '20', fields: FIELDS, langs: 'de' })
  const data = await getJson(`https://search.openfoodfacts.org/search?${params}`)
  const products: OffProduct[] = data?.hits ?? data?.products ?? []
  return products.map(toFood).filter((f): f is Food => !!f)
}
