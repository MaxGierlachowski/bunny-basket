import { routeFromTrip } from './aisles.ts'
import { slug } from './catalog.ts'
import { blsFood, shortName } from './foods.ts'
import { matchFood, type ImportItem, type ImportedRecipe } from './ingredients.ts'
import { nutrientsOf, recipePortion, round, scale } from './nutrition.ts'
import type { Department, Food, HouseholdSettings, Ingredient, ListItem, LogEntry, Meal, MealSlot, Nutrients, PlanEntry, Profile, Recipe } from './types.ts'

/**
 * What a change does to the data, the same for the app and for the server (MCP tools).
 * Pure functions: they get the current records and return the records to write.
 */

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

export const DEFAULT_PROFILE: Profile = { id: 'me', name: '', goalKcal: 2000, macros: { protein: 25, carbs: 45, fat: 30 } }
export const DEFAULT_HOUSEHOLD: HouseholdSettings = { id: 'settings', store: 'billa' }

// Shopping list

export type NewItem = { name: string; department: Department; grams?: number; note?: string; foodId?: string; recipe?: boolean }

/** New list rows for the items; an open item for the same thing gets the amounts added up. `list` holds the rows that are not deleted. */
export function addItems(list: ListItem[], items: NewItem[], addedBy: string): ListItem[] {
  return items.map((item) => {
    const id = item.foodId ?? slug(item.name)
    const open = list.find((i) => i.id === id && !i.done)
    return {
      id,
      name: open?.name ?? item.name,
      department: item.department,
      grams: open?.grams || item.grams ? (open?.grams ?? 0) + (item.grams ?? 0) : undefined,
      note: item.note ?? open?.note,
      done: false,
      addedBy: open?.addedBy ?? addedBy,
      recipe: item.recipe || open?.recipe,
    }
  })
}

/** Into the cart or back out. The time it went in teaches the route of the store. */
export const tick = (item: ListItem, done: boolean, at: string): ListItem => ({ ...item, done, doneAt: done ? (item.done ? item.doneAt : at) : undefined })

/**
 * Einkauf abschließen: everything in the cart goes. Five or more ticked off items teach the store route
 * (the order of the departments). Returns the items to remove and the new household settings, if any.
 */
export function finishTrip(list: ListItem[], household?: HouseholdSettings) {
  const bought = list.filter((i) => i.done)
  const ticked = bought.filter((i) => i.doneAt).sort((a, b) => a.doneAt!.localeCompare(b.doneAt!))
  const settings: HouseholdSettings | undefined = ticked.length >= 5 ? { id: 'settings', store: household?.store ?? 'billa', route: routeFromTrip(ticked) } : undefined
  return { bought, settings }
}

// Plan

/** One recipe per day and meal: planning into a taken slot replaces what was there. */
export function planEntry(plan: PlanEntry[], recipeId: string, day: string, slot: MealSlot, portions: number): PlanEntry {
  const existing = plan.find((p) => p.day === day && p.slot === slot)
  return { id: existing?.id ?? newId(), day, slot, recipeId, portions }
}

// Recipes

/**
 * Imported ingredient lines to foods: the BLS key Chefkoch gives, else the best name match (own foods first).
 * Water is left out, an unknown amount stays open (0). Unknown ones become own foods without values (`newFoods`);
 * the recipe then uses the nutrients the source states.
 */
export function ingredientsFromItems(items: ImportItem[], own: Food[], foods: Map<string, Food>) {
  const newFoods: Food[] = []
  const ingredients: Ingredient[] = items.flatMap((item) => {
    if (!item.name || /^wasser\b/i.test(item.name)) return []
    let food = (item.bls && blsFood(`bls:${item.bls}`)) || matchFood(item.name, own)
    if (!food) {
      const id = `own-${slug(item.name)}`
      food = foods.get(id) ?? newFoods.find((f) => f.id === id) ?? { id, name: item.name.replace(/^\w/, (ch) => ch.toUpperCase()), source: 'own', department: 'sonstiges', per100: { kcal: 0, protein: 0, carbs: 0, fat: 0 } }
      if (!foods.has(id) && !newFoods.includes(food)) newFoods.push(food)
    }
    return [{ foodId: food.id, grams: item.grams ?? 0, text: item.text }]
  })
  return { ingredients, newFoods }
}

/** An imported recipe (link or Chefkoch) as it goes into the book. */
export const recipeFromImport = (draft: ImportedRecipe, id: string, ingredients: Ingredient[]): Recipe => ({
  id,
  name: draft.name,
  servings: draft.servings,
  minutes: draft.minutes,
  image: draft.image,
  source: draft.source,
  nutrition: draft.nutrition,
  rating: draft.rating,
  category: 'alltag',
  ingredients,
  steps: draft.steps,
})

/** Scanned or searched products are kept, so recipes, Mahlzeiten and the diary can use them. The BLS is always there. */
export const shouldRemember = (food: Food, own: Map<string, unknown> | Record<string, unknown>) =>
  food.source !== 'bls' && !(own instanceof Map ? own.has(food.id) : own[food.id])

// Food diary

export type LogDraft = Omit<LogEntry, 'id' | 'personId'>

export const foodLog = (food: Food, grams: number, slot: MealSlot, day: string): LogDraft => ({
  ...scale(food.per100, grams / 100),
  name: shortName(food),
  slot,
  day,
  source: 'produkt',
  refId: food.id,
  amount: grams,
})

export const recipeLog = (recipe: Recipe, foods: Map<string, Food>, portions: number, slot: MealSlot, day: string): LogDraft => ({
  ...scale(recipePortion(recipe, foods), portions),
  name: recipe.name,
  slot,
  day,
  source: 'rezept',
  refId: recipe.id,
  amount: portions,
})

export const mealLog = (meal: Meal, foods: Map<string, Food>, portions: number, slot: MealSlot, day: string): LogDraft => ({
  ...scale(nutrientsOf(meal.ingredients, foods), portions),
  name: meal.name,
  slot,
  day,
  source: 'mahlzeit',
  refId: meal.id,
  amount: portions,
})

export const estimateLog = (name: string, n: Nutrients, slot: MealSlot, day: string): LogDraft => ({ ...n, name, slot, day, source: 'schaetzung' })

/** The diary row: nutrients rounded to whole numbers. */
export const logEntry = (draft: LogDraft, id: string, personId: string): LogEntry => ({ ...draft, ...round(draft), id, personId })
