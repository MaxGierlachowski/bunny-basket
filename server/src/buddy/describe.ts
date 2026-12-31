import type { BuddyDetail } from '../../../shared/buddy.ts'
import { STORES } from '../../../shared/aisles.ts'
import { shortName } from '../../../shared/foods.ts'
import { goalFor } from '../../../shared/nutrition.ts'
import { prefsFrom, type PrefRecord } from '../../../shared/prefs.ts'
import type { Kind } from '../../../shared/sync.ts'
import type { Department, Food, HouseholdSettings, Ingredient, ListItem, LogEntry, Meal, MealSlot, PlanEntry, Recipe } from '../../../shared/types.ts'
import { foodMap, row, rows, stampOf } from '../records.ts'
import { profileOf } from '../tools/diary.ts'
import type { ToolContext } from '../tools/index.ts'

/**
 * What an action or confirmation shows the person: the affected thing by name and, for changes, old and new value in
 * readable words. Built on the server from the exact stored input and the current records, never from model text.
 * `watch` lists the records it is about: a confirmation is refused when one of them changed since the proposal.
 */

type Lang = 'de' | 'en'
export type Description = { target: string; details: BuddyDetail[]; preview?: string; watch: { kind: Kind; id: string }[] }

const pick = (lang: Lang, de: string, en: string) => (lang === 'en' ? en : de)
const cut = (text: string, max = 120) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

export function readableDay(day: string, lang: Lang) {
  const date = new Date(`${day}T12:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'de-AT', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date)
}

const SLOTS: Record<MealSlot, [string, string]> = { fruehstueck: ['Frühstück', 'breakfast'], mittag: ['Mittag', 'lunch'], abend: ['Abend', 'dinner'], snack: ['Snack', 'snack'] }
const slotName = (slot: MealSlot, lang: Lang) => SLOTS[slot]?.[lang === 'en' ? 1 : 0] ?? slot
const when = (lang: Lang, day?: string, slot?: MealSlot) => [day && readableDay(day, lang), slot && slotName(slot, lang)].filter(Boolean).join(' · ')

const DEPARTMENTS: Record<Department, [string, string]> = {
  'obst-gemuese': ['Obst und Gemüse', 'Fruit and veg'], brot: ['Brot und Gebäck', 'Bread and bakery'], feinkost: ['Feinkost', 'Deli'],
  'fleisch-fisch': ['Fleisch und Fisch', 'Meat and fish'], kuehlregal: ['Kühlregal', 'Chilled'], eier: ['Eier', 'Eggs'],
  trocken: ['Nudeln, Reis, Hülsenfrüchte', 'Pasta, rice, pulses'], konserven: ['Konserven und Saucen', 'Tins and sauces'],
  backen: ['Backen und Gewürze', 'Baking and spices'], fruehstueck: ['Frühstück', 'Breakfast'], suesses: ['Süßes', 'Sweets'],
  getraenke: ['Getränke', 'Drinks'], tiefkuehl: ['Tiefkühl', 'Frozen'], drogerie: ['Drogerie', 'Toiletries'], aktion: ['Aktionsware', 'Specials'], sonstiges: ['Sonstiges', 'Other'],
}

const FIELDS: Record<string, [string, string]> = {
  name: ['Name', 'Name'], servings: ['Portionen', 'Servings'], category: ['Kategorie', 'Category'], ingredients: ['Zutaten', 'Ingredients'],
  steps: ['Schritte', 'Steps'], minutes: ['Zeit', 'Time'], freezable: ['Einfrierbar', 'Freezable'], emoji: ['Emoji', 'Emoji'], source: ['Quelle', 'Source'],
  favorite: ['Favorit', 'Favourite'], portions: ['Portionen', 'Portions'], recipeId: ['Rezept', 'Recipe'], day: ['Tag', 'Day'], slot: ['Mahlzeit', 'Meal'],
  grams: ['Menge', 'Amount'], amount: ['Menge', 'Amount'], note: ['Notiz', 'Note'], department: ['Abteilung', 'Aisle'], done: ['Abgehakt', 'Ticked off'],
  unit: ['Einheit', 'Unit'], brand: ['Marke', 'Brand'], kcal: ['Kalorien', 'Calories'], protein: ['Eiweiß', 'Protein'], carbs: ['Kohlenhydrate', 'Carbs'], fat: ['Fett', 'Fat'],
  goalKcal: ['Kalorienziel', 'Calorie goal'], macros: ['Makros', 'Macros'], body: ['Körperdaten', 'Body data'], store: ['Supermarkt', 'Supermarket'], route: ['Laufweg', 'Route'],
  appearance: ['Darstellung', 'Appearance'], bunnyMoments: ['Hasen Momente', 'Bunny moments'], nudges: ['Hinweise', 'Hints'], reminders: ['Erinnerungen', 'Reminders'], photoMode: ['Fotos lesen', 'Reading photos'],
}
const fieldName = (field: string, lang: Lang) => FIELDS[field]?.[lang === 'en' ? 1 : 0] ?? field

const WORDS: Record<string, Record<string, [string, string]>> = {
  category: { alltag: ['Alltag', 'Everyday'], prep: ['Meal Prep', 'Meal prep'], fruehstueck: ['Frühstück', 'Breakfast'], snack: ['Snack', 'Snack'] },
  appearance: { system: ['wie das Handy', 'like the phone'], light: ['hell', 'light'], dark: ['dunkel', 'dark'] },
  bunnyMoments: { aus: ['aus', 'off'], leise: ['ab und zu', 'now and then'], viel: ['oft', 'often'] },
  photoMode: { device: ['das Handy', 'the phone'], same: ['Buddys Modell', "Buddy's model"], api: ['eigenes Foto-Modell', 'own photo model'] },
  unit: { g: ['Gramm', 'grams'], ml: ['Milliliter', 'millilitres'] },
}

/** An ingredient as a line: its own text, or amount and food name. */
const ingredientLine = (i: Ingredient | string | { foodId: string; grams: number; text?: string }, foods: Map<string, Food>) => {
  if (typeof i === 'string') return i
  if (i.text) return i.text
  const food = foods.get(i.foodId)
  return `${i.grams} g ${food ? shortName(food) : i.foodId}`
}

const macrosText = (m: { protein: number; carbs: number; fat: number }, lang: Lang) =>
  lang === 'en' ? `protein ${m.protein} % · carbs ${m.carbs} % · fat ${m.fat} %` : `Eiweiß ${m.protein} % · Kohlenhydrate ${m.carbs} % · Fett ${m.fat} %`

/** A value in readable words. */
function value(ctx: ToolContext, field: string, v: unknown, lang: Lang, unit?: string): string {
  if (v === undefined || v === null || v === '') return '—'
  if (typeof v === 'boolean') return pick(lang, v ? 'ja' : 'nein', v ? 'yes' : 'no')
  const words = WORDS[field]?.[String(v)]
  if (words) return words[lang === 'en' ? 1 : 0]
  switch (field) {
    case 'goalKcal':
    case 'kcal':
      return `${v} kcal`
    case 'protein':
    case 'carbs':
    case 'fat':
    case 'grams':
      return `${v} g`
    case 'amount':
      return `${v} ${unit ?? ''}`.trim()
    case 'portions':
    case 'servings':
      return `${v} ${pick(lang, Number(v) === 1 ? 'Portion' : 'Portionen', Number(v) === 1 ? 'portion' : 'portions')}`
    case 'minutes':
      return `${v} min`
    case 'day':
      return readableDay(String(v), lang)
    case 'slot':
      return slotName(v as MealSlot, lang)
    case 'recipeId':
      return row<Recipe>(ctx.db, ctx.userId, 'recipe', String(v))?.name ?? '—'
    case 'department':
      return DEPARTMENTS[v as Department]?.[lang === 'en' ? 1 : 0] ?? String(v)
    case 'route':
      return (v as Department[]).map((d) => DEPARTMENTS[d]?.[lang === 'en' ? 1 : 0] ?? d).join(', ')
    case 'store':
      return STORES[v as keyof typeof STORES]?.name ?? String(v)
    case 'macros':
      return macrosText(v as { protein: number; carbs: number; fat: number }, lang)
    case 'body': {
      const b = v as { heightCm: number; weightKg: number; age: number }
      return `${b.heightCm} cm · ${b.weightKg} kg · ${b.age} ${pick(lang, 'Jahre', 'years')}`
    }
    case 'ingredients':
    case 'steps': {
      const n = (v as unknown[]).length
      return field === 'steps' ? `${n} ${pick(lang, n === 1 ? 'Schritt' : 'Schritte', n === 1 ? 'step' : 'steps')}` : `${n} ${pick(lang, n === 1 ? 'Zutat' : 'Zutaten', n === 1 ? 'ingredient' : 'ingredients')}`
    }
    case 'source':
      return hostOf(String(v)) ?? cut(String(v))
  }
  return typeof v === 'object' ? cut(JSON.stringify(v)) : cut(String(v))
}

export const hostOf = (url?: string) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : null
  } catch {
    return null
  }
}

/** Old and new value of every field the input changes. Nested nutrients (per100) become one line each. */
function diff(ctx: ToolContext, current: Record<string, any>, input: Record<string, any>, lang: Lang, units: Record<string, string> = {}) {
  const lines: BuddyDetail[] = []
  for (const [field, next] of Object.entries(input)) {
    if (field === 'id' || next === undefined) continue
    if (field === 'per100' && next) {
      for (const [n, v] of Object.entries(next as Record<string, number>)) lines.push({ label: `${fieldName(n, lang)} (100 g)`, from: value(ctx, n, current.per100?.[n], lang), to: value(ctx, n, v, lang) })
      continue
    }
    lines.push({ label: fieldName(field, lang), from: value(ctx, field, current[field], lang, units[field]), to: value(ctx, field, next, lang, units[field]) })
  }
  return lines
}

/** The full content of a recipe or Mahlzeit, for the person to read before confirming. */
function contentPreview(lang: Lang, item: { name: string; servings?: number; ingredients?: unknown[]; steps?: string[]; source?: string }, foods: Map<string, Food>) {
  const lines = [item.name]
  if (item.servings) lines.push(`${item.servings} ${pick(lang, 'Portionen', 'servings')}`)
  if (item.source) lines.push(`${pick(lang, 'Quelle', 'Source')}: ${item.source}`)
  if (item.ingredients?.length) lines.push('', `${pick(lang, 'Zutaten', 'Ingredients')}:`, ...item.ingredients.map((i) => `• ${ingredientLine(i as Ingredient, foods)}`))
  if (item.steps?.length) lines.push('', `${pick(lang, 'Schritte', 'Steps')}:`, ...item.steps.map((s, n) => `${n + 1}. ${s}`))
  return lines.join('\n').slice(0, 4000)
}

const recipeOf = (ctx: ToolContext, id: string) => row<Recipe>(ctx.db, ctx.userId, 'recipe', id)
const entryWhen = (e: PlanEntry | undefined, ctx: ToolContext, lang: Lang) => (e ? [recipeOf(ctx, e.recipeId)?.name ?? '—', when(lang, e.day, e.slot)].join(' · ') : '')

/** For immediate actions `result` is what the tool returned (the name of what it created). */
export function describe(ctx: ToolContext, tool: string, input: any, lang: Lang, result?: any): Description {
  const d: Description = { target: '', details: [], watch: [] }
  const watch = (kind: Kind, id?: string) => id && d.watch.push({ kind, id })
  const foods = () => foodMap(ctx.db, ctx.userId)
  const recipe = (id: string) => {
    watch('recipe', id)
    return recipeOf(ctx, id)
  }

  switch (tool) {
    // Recipes
    case 'create_recipe':
      d.target = input.name
      d.preview = contentPreview(lang, input, foods())
      break
    case 'import_recipe_from_link':
    case 'import_chefkoch_recipe':
      d.target = result?.name ?? ''
      break
    case 'update_recipe': {
      const r = recipe(input.id)
      d.target = r?.name ?? input.id
      const { ingredients, steps, ...rest } = input
      d.details = diff(ctx, r ?? {}, { ...rest, ingredients, steps }, lang)
      if (ingredients || steps) d.preview = contentPreview(lang, { name: input.name ?? r?.name ?? '', ingredients: ingredients ?? r?.ingredients, steps: steps ?? r?.steps }, foods())
      break
    }
    case 'delete_recipe':
    case 'remove_recipe_image':
    case 'mark_recipe_cooked':
      d.target = recipe(input.id)?.name ?? input.id
      if (tool === 'delete_recipe') d.details = [{ label: pick(lang, 'Für', 'For'), to: pick(lang, 'den ganzen Haushalt', 'the whole household') }]
      break
    case 'set_recipe_favorite': {
      const r = recipe(input.id)
      d.target = r?.name ?? input.id
      d.details = diff(ctx, r ?? {}, { favorite: input.favorite }, lang)
      break
    }
    case 'set_recipe_image':
    case 'offer_recipe_images': {
      const r = recipe(input.id ?? input.recipeId)
      d.target = r?.name ?? ''
      const picture = input.url ? hostOf(input.url) : input.data ? pick(lang, 'mitgeschicktes Bild', 'attached picture') : pick(lang, 'das gewählte', 'the chosen one')
      // Choosing from pictures without one yet: the previews say it all
      if (r?.image || tool === 'set_recipe_image') d.details = [{ label: pick(lang, 'Bild', 'Picture'), from: r?.image ? pick(lang, 'bisheriges Bild', 'current picture') : '—', to: picture ?? '—' }]
      break
    }
    // Week plan
    case 'plan_recipe': {
      const r = recipe(input.recipeId)
      d.target = [r?.name ?? input.recipeId, when(lang, input.day, input.slot ?? 'abend')].join(' · ')
      // After the run the slot holds the new entry itself: only before it is something replaced
      const taken = result ? undefined : rows<PlanEntry>(ctx.db, ctx.userId, 'plan').find((p) => p.day === input.day && p.slot === (input.slot ?? 'abend'))
      if (taken) {
        watch('plan', taken.id)
        d.target = r?.name ?? input.recipeId
        d.details = [
          { label: pick(lang, 'Statt', 'Instead of'), from: recipeOf(ctx, taken.recipeId)?.name ?? '—', to: r?.name ?? '—' },
          { label: pick(lang, 'Wann', 'When'), to: when(lang, input.day, input.slot ?? 'abend') },
        ]
      }
      break
    }
    case 'update_plan_entry':
    case 'remove_plan_entry': {
      watch('plan', input.id)
      const e = row<PlanEntry>(ctx.db, ctx.userId, 'plan', input.id)
      d.target = entryWhen(e, ctx, lang)
      if (tool === 'update_plan_entry') d.details = diff(ctx, e ?? {}, input, lang)
      break
    }
    case 'add_plan_to_list': {
      const entries = rows<PlanEntry>(ctx.db, ctx.userId, 'plan').filter((p) => input.entryIds?.includes(p.id))
      d.target = entries.length ? entries.map((e) => recipeOf(ctx, e.recipeId)?.name).filter(Boolean).join(', ') : input.from ? `${readableDay(input.from, lang)} + ${input.days ?? 7} ${pick(lang, 'Tage', 'days')}` : pick(lang, 'diese Woche', 'this week')
      break
    }
    // Shopping list
    case 'add_to_list':
      d.target = input.items.map((i: any) => i.name ?? foods().get(i.foodId)?.name).filter(Boolean).join(', ')
      break
    case 'add_recipe_to_list':
      d.target = recipe(input.recipeId)?.name ?? input.recipeId
      if (input.portions) d.details = [{ label: fieldName('portions', lang), to: value(ctx, 'portions', input.portions, lang) }]
      break
    case 'update_list_item':
    case 'tick_list_item':
    case 'remove_list_item': {
      watch('list', input.id)
      const item = row<ListItem>(ctx.db, ctx.userId, 'list', input.id)
      d.target = item?.name ?? input.id
      if (tool === 'remove_list_item' && item?.grams) d.details = [{ label: fieldName('grams', lang), to: value(ctx, 'grams', item.grams, lang) }]
      else if (tool !== 'remove_list_item') d.details = diff(ctx, item ?? {}, tool === 'tick_list_item' ? { done: input.done ?? true } : input, lang)
      break
    }
    case 'clear_list':
    case 'finish_shopping': {
      const gone = rows<ListItem>(ctx.db, ctx.userId, 'list').filter((i) => (tool === 'clear_list' && !input.onlyDone) || i.done)
      for (const i of gone) watch('list', i.id)
      d.target = `${gone.length} ${pick(lang, gone.length === 1 ? 'Eintrag' : 'Einträge', gone.length === 1 ? 'item' : 'items')}`
      if (tool === 'finish_shopping') watch('household', 'settings')
      d.preview = gone.map((i) => `• ${i.name}`).join('\n') || undefined
      break
    }
    // Foods and Mahlzeiten
    case 'create_own_food':
    case 'update_own_food': {
      const id = tool === 'update_own_food' ? input.id : input.barcode ? `own:${input.barcode}` : undefined
      const food = id ? row<Food>(ctx.db, ctx.userId, 'food', id) : undefined
      if (food) watch('food', id)
      d.target = food ? shortName(food) : input.name
      if (food) d.details = diff(ctx, food, tool === 'create_own_food' ? { name: input.name, brand: input.brand, per100: input.per100 } : input, lang)
      break
    }
    case 'create_meal':
      d.target = input.name
      d.preview = contentPreview(lang, input, foods())
      break
    case 'update_meal':
    case 'delete_meal': {
      watch('meal', input.id)
      const meal = row<Meal>(ctx.db, ctx.userId, 'meal', input.id)
      d.target = meal?.name ?? input.id
      if (tool === 'update_meal') {
        d.details = diff(ctx, meal ?? {}, input, lang)
        if (input.ingredients) d.preview = contentPreview(lang, { name: input.name ?? meal?.name ?? '', ingredients: input.ingredients }, foods())
      }
      break
    }
    // Diary
    case 'log_food':
    case 'log_recipe':
    case 'log_meal':
    case 'log_estimate': {
      const name = tool === 'log_food' ? foods().get(input.foodId) && shortName(foods().get(input.foodId)!) : tool === 'log_recipe' ? recipeOf(ctx, input.recipeId)?.name : tool === 'log_meal' ? row<Meal>(ctx.db, ctx.userId, 'meal', input.mealId)?.name : input.name
      d.target = [name ?? '', when(lang, input.day ?? ctx.today(), input.slot)].filter(Boolean).join(' · ')
      const amount = tool === 'log_food' ? value(ctx, 'grams', input.grams, lang) : tool === 'log_estimate' ? value(ctx, 'kcal', input.kcal, lang) : value(ctx, 'portions', input.portions, lang)
      d.details = [{ label: fieldName('amount', lang), to: amount }]
      break
    }
    case 'update_diary_entry':
    case 'remove_diary_entry': {
      watch('log', input.id)
      const e = row<LogEntry>(ctx.db, ctx.userId, 'log', input.id)
      d.target = e?.name ?? input.id
      const unit = e?.source === 'produkt' ? 'g' : pick(lang, 'Portionen', 'portions')
      d.details = [{ label: pick(lang, 'Eintrag', 'Entry'), to: [when(lang, e?.day, e?.slot), e && `${Math.round(e.kcal)} kcal`].filter(Boolean).join(' · ') }]
      if (tool === 'update_diary_entry') d.details.push(...diff(ctx, e ?? {}, input, lang, { amount: unit }))
      break
    }
    // Profile, household, settings
    case 'update_profile': {
      watch('profile', 'me')
      const p = profileOf(ctx)
      const { body, ...rest } = input
      d.details = diff(ctx, p, { name: rest.name, goalKcal: rest.goalKcal ?? (body ? goalFor(body) : undefined), macros: rest.macros, body }, lang)
      break
    }
    case 'update_household_settings': {
      watch('household', 'settings')
      const s = row<HouseholdSettings>(ctx.db, ctx.userId, 'household', 'settings')
      d.details = diff(ctx, s ?? {}, input, lang)
      break
    }
    case 'create_invite_code':
      d.details = [{ label: pick(lang, 'Wirkung', 'Effect'), to: pick(lang, 'Wer den Code hat, kann eurem Haushalt beitreten', 'Whoever has the code can join your household') }]
      break
    case 'update_settings': {
      for (const key of Object.keys(input)) watch('setting', key)
      d.details = diff(ctx, prefsFrom(rows<PrefRecord>(ctx.db, ctx.userId, 'setting')), input, lang)
      break
    }
  }
  d.target = cut(d.target ?? '', 160)
  return d
}

/** The current state of the records a confirmation is about: it must still be the same when the person confirms. */
export const stamps = (ctx: ToolContext, watch: Description['watch']) => watch.map((w) => ({ ...w, stamp: stampOf(ctx.db, ctx.userId, w.kind, w.id) }))
