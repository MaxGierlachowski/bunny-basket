import { LEGACY_FOODS } from '../../shared/catalog.ts'
import { BLS_FOODS } from '../../shared/foods.ts'
import { DEFAULT_TRANSCRIBE_MODEL, aiTarget, canTranscribe, type AiSettings, type BuddyRequest, type BuddyWidget, type Estimate, type LabelValues } from '../../shared/buddy.ts'
import { numberIn } from '../../shared/label.ts'
import { recipePortion } from '../../shared/nutrition.ts'
import type { Food, ListItem, LogEntry, PlanEntry, Recipe } from '../../shared/types.ts'
import type { Db } from './db.ts'
import { assertPublic, BlockedAddress, type Net } from './net.ts'
import { recordsOf } from './households.ts'

/** Settings for one request: the person's connection, and in tests the fake network. */
export type AiCall = AiSettings & { net?: Net; signal?: AbortSignal }

/** Removes the key from a provider's text, also parts of six characters or more (some quote it masked or cut). */
export function redact(text: string, key: string) {
  return text.replace(/[\w.~+/=-]{6,}/g, (word) => {
    for (let i = 0; i + 6 <= key.length; i++) if (word.includes(key.slice(i, i + 6))) return '[key]'
    return word
  })
}

/**
 * Calls an OpenAI compatible API with the person's own key. Own addresses must resolve to public addresses (net.ts),
 * redirects are not followed: the key only goes to the address it was given for.
 */
async function callApi(ai: AiCall, path: string, body?: BodyInit, json = true) {
  const url = new URL(`${aiTarget(ai).baseUrl}${path}`)
  let res: Response
  try {
    if (ai.baseUrl) await assertPublic(url, ai.net)
    res = await (ai.net?.fetch ?? fetch)(url, {
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: { Authorization: `Bearer ${ai.key}`, ...(json && { 'Content-Type': 'application/json' }) },
      body,
      signal: ai.signal ? AbortSignal.any([ai.signal, AbortSignal.timeout(90_000)]) : AbortSignal.timeout(90_000),
    })
  } catch (e) {
    if (ai.signal?.aborted) throw ai.signal.reason
    if (e instanceof BlockedAddress) throw new AiError(400, 'Diese KI-Adresse geht nicht: nur öffentliche https Adressen.')
    throw new AiError(502, 'Die KI ist gerade nicht erreichbar.')
  }
  if (res.status >= 300 && res.status < 400) throw new AiError(502, 'Die KI-Adresse leitet weiter, das wird aus Sicherheitsgründen nicht befolgt.')
  const data = (await res.json().catch(() => null)) as any
  if (!res.ok) throw new AiError(res.status, redact(String(data?.error?.message ?? `AI answered ${res.status}`), ai.key).slice(0, 500))
  return data
}

export class AiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const chat = (ai: AiCall, body: object) => callApi(ai, '/chat/completions', JSON.stringify({ model: aiTarget(ai).model, ...body }))

const fn = (name: string, description: string, properties: object = {}, required: string[] = []) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', properties, required, additionalProperties: false } },
})

const SLOT = { type: 'string', enum: ['fruehstueck', 'mittag', 'abend', 'snack'] }
const DAY = { type: 'string', description: 'YYYY-MM-DD' }
const NUM = { type: 'number' }

const TOOLS = [
  fn('find_recipes', 'Recipes in the household recipe book with kcal per portion. Empty query lists all.', { query: { type: 'string' } }),
  fn('get_week_plan', 'Planned meals from today on.'),
  fn('get_shopping_list', 'Open items on the shopping list.'),
  fn('get_day_log', 'What the person logged on a day and their kcal goal.', { day: DAY }, ['day']),
  fn('show_recipes', 'Show up to 3 recipe cards the person can pick from.', { recipeIds: { type: 'array', items: { type: 'string' } } }, ['recipeIds']),
  fn('propose_plan', 'Suggest planning a recipe. The person confirms.', { recipeId: { type: 'string' }, day: DAY, slot: SLOT, portions: NUM, addToList: { type: 'boolean' } }, ['recipeId', 'day', 'slot', 'portions', 'addToList']),
  fn('propose_list_items', 'Suggest items for the shopping list. The person confirms.', { items: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, grams: NUM }, required: ['name'] } } }, ['items']),
  fn('propose_log', 'Suggest logging food the person ate. The person confirms.', { name: { type: 'string' }, slot: SLOT, day: DAY, kcal: NUM, protein: NUM, carbs: NUM, fat: NUM }, ['name', 'slot', 'day', 'kcal', 'protein', 'carbs', 'fat']),
  fn('propose_recipe', 'Suggest a new recipe for the book. Ingredients as lines like "200 g Mehl". The person confirms.', {
    name: { type: 'string' },
    servings: NUM,
    category: { type: 'string', enum: ['alltag', 'prep', 'fruehstueck', 'snack'] },
    ingredients: { type: 'array', items: { type: 'string' } },
    steps: { type: 'array', items: { type: 'string' } },
  }, ['name', 'servings', 'category', 'ingredients', 'steps']),
]

const SYSTEM = (today: string, lang: 'de' | 'en' = 'de') => `Du bist Buddy, der freundliche Hasen Assistent in der App Bunny Basket (Rezepte, Wochenplan, Einkaufsliste, Kalorien).
${lang === 'en' ? 'Antworte kurz, warm und auf Englisch, die Person nutzt die App auf Englisch. Namen von Rezepten und Zutaten, die du vorschlägst, auch auf Englisch.' : 'Antworte kurz, warm und auf Deutsch (österreichische Begriffe wie Topfen, Paradeiser, Faschiertes sind willkommen).'} Heute ist ${today}.
Ändere nie selbst etwas: nutze die propose_ und show_ Werkzeuge, die Person bestätigt dann in der App.
Getränke und Wasser trackt die App nicht. Gib keine medizinischen Diagnosen.`

/** Runs Buddy: read tools are answered here, suggestions come back as widgets. */
export async function buddy(db: Db, userId: string, ai: AiCall, { messages, today, lang }: Omit<BuddyRequest, 'ai'>) {
  const foods = new Map<string, Food>([...LEGACY_FOODS, ...BLS_FOODS, ...recordsOf<Food>(db, userId, 'food')].map((f) => [f.id, f]))
  const recipes = recordsOf<Recipe>(db, userId, 'recipe')
  const widgets: BuddyWidget[] = []

  const run = (name: string, args: any): unknown => {
    switch (name) {
      case 'find_recipes': {
        const query = String(args.query ?? '').toLowerCase()
        return recipes
          .filter((r) => !query || r.name.toLowerCase().includes(query) || r.category === query)
          .slice(0, 30)
          .map((r) => ({ id: r.id, name: r.name, category: r.category, minutes: r.minutes, kcalPerPortion: Math.round(recipePortion(r, foods).kcal) }))
      }
      case 'get_week_plan':
        return recordsOf<PlanEntry>(db, userId, 'plan')
          .filter((p) => p.day >= today)
          .map((p) => ({ ...p, recipe: recipes.find((r) => r.id === p.recipeId)?.name }))
      case 'get_shopping_list':
        return recordsOf<ListItem>(db, userId, 'list').filter((i) => !i.done).map((i) => i.name)
      case 'get_day_log': {
        const profile = recordsOf<{ goalKcal?: number }>(db, userId, 'profile')[0]
        const entries = recordsOf<LogEntry>(db, userId, 'log').filter((e) => e.day === args.day)
        return { goalKcal: profile?.goalKcal, entries: entries.map(({ name, slot, kcal }) => ({ name, slot, kcal })) }
      }
      case 'show_recipes':
        widgets.push({ type: 'recipes', recipeIds: args.recipeIds.filter((id: string) => recipes.some((r) => r.id === id)).slice(0, 3) })
        return 'shown'
      case 'propose_plan':
        widgets.push({ type: 'plan', recipeId: args.recipeId, day: args.day, slot: args.slot, portions: args.portions, addToList: args.addToList })
        return 'waiting for confirmation'
      case 'propose_list_items':
        widgets.push({ type: 'list', items: args.items })
        return 'waiting for confirmation'
      case 'propose_log': {
        const { name, slot, day, kcal, protein, carbs, fat } = args
        widgets.push({ type: 'log', entry: { name, slot, day, kcal, protein, carbs, fat } })
        return 'waiting for confirmation'
      }
      case 'propose_recipe':
        widgets.push({ type: 'recipe', recipe: args })
        return 'waiting for confirmation'
      default:
        return 'unknown tool'
    }
  }

  const history: any[] = [{ role: 'system', content: SYSTEM(today, lang) }, ...messages.slice(-20)]
  for (let round = 0; round < 6; round++) {
    const data = await chat(ai, { messages: history, tools: TOOLS })
    const message = data.choices?.[0]?.message
    if (!message?.tool_calls?.length) return { reply: message?.content ?? '', widgets }
    history.push(message)
    for (const call of message.tool_calls) {
      let result: unknown
      try {
        result = run(call.function.name, JSON.parse(call.function.arguments || '{}'))
      } catch {
        result = 'invalid arguments'
      }
      history.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) })
    }
  }
  return { reply: 'Das war mir gerade zu viel auf einmal. Magst du es nochmal kürzer fragen?', widgets }
}

/** Estimates name, portion size and nutrients from a description or a photo (base64 JPEG). */
export async function estimate(ai: AiCall, input: { text?: string; image?: string; lang?: 'de' | 'en' }): Promise<Estimate> {
  const content: any[] = [{ type: 'text', text: input.text || 'Was ist auf dem Foto und wie viel davon?' }]
  if (input.image) content.push({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${input.image}` } })
  const data = await chat(ai, {
    messages: [
      { role: 'system', content: `Schätze das Essen: kurzer ${input.lang === 'en' ? 'englischer' : 'deutscher'} Name, Portion in Gramm und Nährwerte für die ganze Portion. Antworte nur mit JSON: {"name","grams","kcal","protein","carbs","fat"}.` },
      { role: 'user', content },
    ],
    // Only OpenAI knows response_format for sure, the others get the JSON from the prompt.
    ...((ai.provider ?? 'openai') === 'openai' && { response_format: { type: 'json_object' } }),
  })
  const answer = String(data.choices?.[0]?.message?.content ?? '')
  const result = JSON.parse(answer.match(/\{[\s\S]*\}/)?.[0] ?? '{}')
  const n = (v: unknown) => Math.max(0, Math.round(Number(v) || 0))
  return { name: String(result.name ?? 'Essen'), grams: n(result.grams), kcal: n(result.kcal), protein: n(result.protein), carbs: n(result.carbs), fat: n(result.fat) }
}

/** The value of the first key that matches, also one level deep ({"per100g": {...}}). */
function pick(result: Record<string, unknown>, pattern: RegExp): unknown {
  for (const [key, value] of Object.entries(result)) if (pattern.test(key) && (typeof value !== 'object' || value === null)) return value
  for (const value of Object.values(result)) if (value && typeof value === 'object' && !Array.isArray(value)) {
    const found = pick(value as Record<string, unknown>, pattern)
    if (found !== undefined) return found
  }
  return undefined
}

/** Reads the nutrition table of a pack: values per 100 g or 100 ml, never per portion. */
export async function readLabel(ai: AiCall, image: string): Promise<LabelValues> {
  const data = await chat(ai, {
    messages: [
      {
        role: 'system',
        content:
          'Lies die Nährwerttabelle auf dem Foto einer Lebensmittelpackung. Nimm die Spalte pro 100 g oder 100 ml, nicht pro Portion. Antworte nur mit JSON, Zahlen ohne Einheit: {"name":string|null,"brand":string|null,"unit":"g"|"ml","kcal":number,"protein":number,"carbs":number,"fat":number}. Siehst du keine Nährwerttabelle, antworte {"error":"keine Tabelle"}.',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Nährwerte pro 100 g oder 100 ml von dieser Packung:' },
          // detail high: with the default the image is scaled down until the small print is unreadable
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image}`, ...((ai.provider ?? 'openai') === 'openai' && { detail: 'high' }) } },
        ],
      },
    ],
    ...((ai.provider ?? 'openai') === 'openai' && { response_format: { type: 'json_object' } }),
  })
  const answer = String(data.choices?.[0]?.message?.content ?? '')
  let result: Record<string, unknown> = {}
  try {
    result = JSON.parse(answer.match(/\{[\s\S]*\}/)?.[0] ?? '{}')
  } catch {
    console.warn('label: answer was no JSON', answer.slice(0, 300))
  }
  const n = (v: unknown, unit?: string) => Math.round(numberIn(v, unit) * 10) / 10
  const text = (v: unknown) => (typeof v === 'string' && v.trim() && v !== 'null' ? v.trim() : undefined)
  const label: LabelValues = {
    name: text(result.name),
    brand: text(result.brand),
    unit: String(pick(result, /^(unit|einheit)$/i) ?? '').toLowerCase() === 'ml' ? 'ml' : 'g',
    kcal: n(pick(result, /kcal|kalorien|energ|calor/i), 'kcal'),
    protein: n(pick(result, /protein|eiwei/i)),
    carbs: n(pick(result, /carb|kohlenhydr/i)),
    fat: n(pick(result, /^(fat|fett|total_?fat)$/i) ?? pick(result, /fat|fett/i)),
  }
  if (!label.kcal && !label.protein && !label.carbs && !label.fat) {
    console.warn('label: no values in answer', { provider: ai.provider ?? 'openai', model: aiTarget(ai).model, imageKb: Math.round((image.length * 3) / 4 / 1024) }, answer.slice(0, 300))
    throw new AiError(422, 'Auf dem Foto konnte ich keine Nährwerttabelle lesen. Fotografiere die Tabelle gerade, scharf und ohne Spiegelung, oder trag die Werte selbst ein.')
  }
  return label
}

/**
 * The speech to text model. An own address (e.g. LiteLLM) names its models itself, so its list is asked; without a
 * readable list the default is tried.
 */
async function transcribeModel(ai: AiCall) {
  if (!ai.baseUrl) return DEFAULT_TRANSCRIBE_MODEL
  const list = await callApi(ai, '/models').catch(() => null)
  const ids: string[] = Array.isArray(list?.data) ? list.data.map((m: any) => String(m?.id ?? '')).filter(Boolean) : []
  if (!ids.length || ids.includes(DEFAULT_TRANSCRIBE_MODEL)) return DEFAULT_TRANSCRIBE_MODEL
  const model = ids.find((id) => /transcri|whisper|voxtral/i.test(id) && !/realtime|diarize/i.test(id))
  if (!model) throw new AiError(400, 'Unter deiner KI-Adresse gibt es kein Modell für Sprache. Richte dort eines ein, zum Beispiel gpt-transcribe oder whisper.')
  return model
}

/** Speech to text for Buddy's voice input. audio is base64, e.g. m4a from the recorder. */
export async function transcribe(ai: AiCall, audio: string, mime = 'audio/m4a', lang: 'de' | 'en' = 'de') {
  if (!canTranscribe(ai)) throw new AiError(400, 'Spracheingabe geht nur mit einem OpenAI Schlüssel')
  const form = new FormData()
  form.append('model', await transcribeModel(ai))
  form.append('language', lang)
  form.append('file', new Blob([Buffer.from(audio, 'base64')], { type: mime }), `voice.${mime.split('/')[1] ?? 'm4a'}`)
  const data = await callApi(ai, '/audio/transcriptions', form, false)
  return String(data.text ?? '')
}
