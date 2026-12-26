import { routeFromTrip } from '@shared/aisles.ts'
import { blsFood, shortName } from '@shared/foods.ts'
import { matchFood, type ImportItem, type ImportedRecipe } from '@shared/ingredients.ts'
import { nutrientsOf, recipePortion, round, scale } from '@shared/nutrition.ts'
import { slug } from '@shared/catalog.ts'
import { planToList as sharedPlanToList } from '@shared/shopping.ts'
import type { Department, Food, ListItem, LogEntry, Meal, MealSlot, Nutrients, PlanEntry, Recipe } from '@shared/types.ts'
import { alive, newId, useApp } from '@/store'
import { useSettings } from '@/store/settings'
import { track } from './analytics'
import { today } from './days'
import { deleteMeal, writeMeal } from './health'

const state = () => useApp.getState()
const me = () => state().userId ?? 'me'

// Shopping list

export type NewItem = { name: string; department: Department; grams?: number; note?: string; foodId?: string; recipe?: boolean }

/** Adds items; an open item for the same thing gets the amounts added up. */
export function addToList(items: NewItem[]) {
  const list = state().list
  const rows: ListItem[] = items.map((item) => {
    const id = item.foodId ?? slug(item.name)
    const open = list[id] && !list[id].deleted && !list[id].done ? list[id] : undefined
    return {
      id,
      name: open?.name ?? item.name,
      department: item.department,
      grams: open?.grams || item.grams ? (open?.grams ?? 0) + (item.grams ?? 0) : undefined,
      note: item.note ?? open?.note,
      done: false,
      addedBy: open?.addedBy ?? me(),
      recipe: item.recipe || open?.recipe,
    }
  })
  state().putMany('list', rows)
}

export function toggleItem(item: ListItem) {
  state().put('list', { ...item, done: !item.done, doneAt: item.done ? undefined : new Date().toISOString() })
}

/** Removes what is in the cart. Learns the route from the order things were ticked off. Returns the number bought. */
export function finishShopping() {
  const s = state()
  const done = alive(s.list).filter((i) => i.done)
  const ticked = [...done].filter((i) => i.doneAt).sort((a, b) => a.doneAt!.localeCompare(b.doneAt!))
  if (ticked.length >= 5) {
    const household = s.household.settings
    s.put('household', { id: 'settings', store: household?.store ?? 'billa', route: routeFromTrip(ticked) })
  }
  for (const item of done) s.remove('list', item.id)
  track('shopping_finished', { items: done.length })
  return done.length
}

/** Ingredients of planned recipes onto the list, scaled to the planned portions. Returns how many items. */
export function planToList(entries: PlanEntry[], recipes: Map<string, Recipe>, foods: Map<string, Food>) {
  const items = sharedPlanToList(entries, recipes, foods)
  addToList(items.map(({ id, name, department, grams }) => ({ foodId: id, name, department, grams, recipe: true })))
  track('plan_to_list', { items: items.length })
  return items.length
}

// Plan

export function planRecipe(recipeId: string, day: string, slot: MealSlot, portions: number) {
  const existing = alive(state().plan).find((p) => p.day === day && p.slot === slot)
  state().put('plan', { id: existing?.id ?? newId(), day, slot, recipeId, portions })
  track('meal_planned', { slot })
}

// Food diary

function log(entry: Omit<LogEntry, 'id' | 'personId'>) {
  const row: LogEntry = { ...entry, ...round(entry), id: newId(), personId: me() }
  state().put('log', row)
  if (useSettings.getState().health) writeMeal(row).catch(() => undefined)
  track('food_logged', { source: row.source, slot: row.slot })
  return row
}

export const logFood = (food: Food, grams: number, slot: MealSlot, day = today()) =>
  log({ ...scale(food.per100, grams / 100), name: shortName(food), slot, day, source: 'produkt', refId: food.id, amount: grams })

export const logRecipe = (recipe: Recipe, foods: Map<string, Food>, portions: number, slot: MealSlot, day = today()) =>
  log({ ...scale(recipePortion(recipe, foods), portions), name: recipe.name, slot, day, source: 'rezept', refId: recipe.id, amount: portions })

export const logMeal = (meal: Meal, foods: Map<string, Food>, portions: number, slot: MealSlot, day = today()) =>
  log({ ...scale(nutrientsOf(meal.ingredients, foods), portions), name: meal.name, slot, day, source: 'mahlzeit', refId: meal.id, amount: portions })

export const logEstimate = (name: string, n: Nutrients, slot: MealSlot, day = today()) => log({ ...n, name, slot, day, source: 'schaetzung' })

export function undoLog(id: string) {
  state().remove('log', id)
  if (useSettings.getState().health) deleteMeal(id).catch(() => undefined)
}

// Recipes

/**
 * Imported ingredient lines to foods: the BLS key Chefkoch gives, else the best name match (own foods first).
 * Water is left out, an unknown amount stays open (0). Unknown ones become own foods without values; the recipe then uses the nutrients the source states.
 */
export function ingredientsFromItems(items: ImportItem[], foods: Map<string, Food>) {
  const own: Food[] = []
  const known = alive(state().food)
  const ingredients = items.flatMap((item) => {
    if (!item.name || /^wasser\b/i.test(item.name)) return []
    let food = (item.bls && blsFood(`bls:${item.bls}`)) || matchFood(item.name, known)
    if (!food) {
      const id = `own-${slug(item.name)}`
      food = foods.get(id) ?? { id, name: item.name.replace(/^\w/, (ch) => ch.toUpperCase()), source: 'own', department: 'sonstiges', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }
      if (!foods.has(id)) own.push(food)
    }
    return [{ foodId: food.id, grams: item.grams ?? 0, text: item.text }]
  })
  if (own.length) state().putMany('food', own)
  return ingredients
}

/** Saves an imported recipe (link or Chefkoch) into the book. Returns its id. */
export function saveImported(draft: ImportedRecipe, foods: Map<string, Food>, from: 'link' | 'chefkoch') {
  const id = newId()
  track('recipe_added', { source: from })
  saveRecipe({
    id,
    name: draft.name,
    servings: draft.servings,
    minutes: draft.minutes,
    image: draft.image,
    source: draft.source,
    nutrition: draft.nutrition,
    rating: draft.rating,
    category: 'alltag',
    ingredients: ingredientsFromItems(draft.items, foods),
    steps: draft.steps,
  })
  return id
}

export function saveRecipe(recipe: Recipe) {
  state().put('recipe', recipe)
}

export function markCooked(recipe: Recipe) {
  state().put('recipe', { ...recipe, cookedAt: new Date().toISOString() })
  track('recipe_cooked')
}

/** Keeps a scanned or searched product so recipes, Mahlzeiten and the diary can use it. */
export function rememberFood(food: Food) {
  if (food.source !== 'bls' && !state().food[food.id]) state().put('food', food)
}
