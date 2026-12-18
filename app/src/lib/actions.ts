import { routeFromTrip } from '@shared/aisles.ts'
import { matchFood, parseIngredient } from '@shared/ingredients.ts'
import { nutrientsOf, perPortion, round, scale } from '@shared/nutrition.ts'
import { slug } from '@shared/catalog.ts'
import { planToList as sharedPlanToList } from '@shared/shopping.ts'
import type { Department, Food, ListItem, LogEntry, Meal, MealSlot, Nutrients, PlanEntry, Recipe } from '@shared/types.ts'
import { alive, newId, useApp } from '@/store'
import { useSettings } from '@/store/settings'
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
  return done.length
}

/** Ingredients of planned recipes onto the list, scaled to the planned portions. Returns how many items. */
export function planToList(entries: PlanEntry[], recipes: Map<string, Recipe>, foods: Map<string, Food>) {
  const items = sharedPlanToList(entries, recipes, foods)
  addToList(items.map(({ id, name, department, grams }) => ({ foodId: id, name, department, grams, recipe: true })))
  return items.length
}

// Plan

export function planRecipe(recipeId: string, day: string, slot: MealSlot, portions: number) {
  const existing = alive(state().plan).find((p) => p.day === day && p.slot === slot)
  state().put('plan', { id: existing?.id ?? newId(), day, slot, recipeId, portions })
}

// Food diary

function log(entry: Omit<LogEntry, 'id' | 'personId'>) {
  const row: LogEntry = { ...entry, ...round(entry), id: newId(), personId: me() }
  state().put('log', row)
  if (useSettings.getState().health) writeMeal(row).catch(() => undefined)
  return row
}

export const logFood = (food: Food, grams: number, slot: MealSlot, day = today()) =>
  log({ ...scale(food.per100, grams / 100), name: food.name, slot, day, source: 'produkt', refId: food.id, amount: grams })

export const logRecipe = (recipe: Recipe, foods: Map<string, Food>, portions: number, slot: MealSlot, day = today()) =>
  log({ ...scale(perPortion(recipe.ingredients, recipe.servings, foods), portions), name: recipe.name, slot, day, source: 'rezept', refId: recipe.id, amount: portions })

export const logMeal = (meal: Meal, foods: Map<string, Food>, portions: number, slot: MealSlot, day = today()) =>
  log({ ...scale(nutrientsOf(meal.ingredients, foods), portions), name: meal.name, slot, day, source: 'mahlzeit', refId: meal.id, amount: portions })

export const logEstimate = (name: string, n: Nutrients, slot: MealSlot, day = today()) => log({ ...n, name, slot, day, source: 'schaetzung' })

export function undoLog(id: string) {
  state().remove('log', id)
  if (useSettings.getState().health) deleteMeal(id).catch(() => undefined)
}

// Recipes

/** Turns ingredient lines ("200 g Mehl") into catalogue foods; unknown ones become own foods without values. */
export function ingredientsFromLines(lines: string[], foods: Map<string, Food>) {
  const own: Food[] = []
  const ingredients = lines.flatMap((line) => {
    const { grams, name } = parseIngredient(line)
    if (!name) return []
    let food = matchFood(name, foods.values())
    if (!food) {
      food = { id: `own-${slug(name)}`, name: name.replace(/^\w/, (ch) => ch.toUpperCase()), department: 'sonstiges', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }
      own.push(food)
    }
    return [{ foodId: food.id, grams: grams ?? 100 }]
  })
  if (own.length) state().putMany('food', own)
  return ingredients
}

export function saveRecipe(recipe: Recipe) {
  state().put('recipe', recipe)
}

export function markCooked(recipe: Recipe) {
  state().put('recipe', { ...recipe, cookedAt: new Date().toISOString() })
}

/** Keeps a scanned or searched product so recipes, Mahlzeiten and the diary can use it. */
export function rememberFood(food: Food) {
  if (!state().food[food.id]) state().put('food', food)
}
