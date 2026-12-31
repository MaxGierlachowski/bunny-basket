import type { ImportItem, ImportedRecipe } from '@shared/ingredients.ts'
import { planToList as sharedPlanToList } from '@shared/shopping.ts'
import {
  addItems,
  estimateLog,
  finishTrip,
  foodLog,
  ingredientsFromItems as sharedIngredients,
  logEntry,
  mealLog,
  planEntry,
  recipeFromImport,
  recipeLog,
  shouldRemember,
  tick,
  type LogDraft,
  type NewItem,
} from '@shared/rules.ts'
import type { Food, ListItem, Meal, MealSlot, Nutrients, PlanEntry, Recipe } from '@shared/types.ts'
import { alive, newId, useApp } from '@/store'
import { useSettings } from '@/store/settings'
import { track } from './analytics'
import { today } from './days'
import { deleteMeal, writeMeal } from './health'

export type { NewItem }

const state = () => useApp.getState()
const me = () => state().userId ?? 'me'

// Shopping list

/** Adds items; an open item for the same thing gets the amounts added up. */
export function addToList(items: NewItem[]) {
  state().putMany('list', addItems(alive(state().list), items, me()))
}

export function toggleItem(item: ListItem) {
  state().put('list', tick(item, !item.done, new Date().toISOString()))
}

/** Removes what is in the cart. Learns the route from the order things were ticked off. Returns the number bought. */
export function finishShopping() {
  const s = state()
  const { bought, settings } = finishTrip(alive(s.list), s.household.settings)
  if (settings) s.put('household', settings)
  for (const item of bought) s.remove('list', item.id)
  track('shopping_finished', { items: bought.length })
  return bought.length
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
  state().put('plan', planEntry(alive(state().plan), recipeId, day, slot, portions))
  track('meal_planned', { slot })
}

// Food diary

function log(draft: LogDraft) {
  const row = logEntry(draft, newId(), me())
  state().put('log', row)
  if (useSettings.getState().health) writeMeal(row).catch(() => undefined)
  track('food_logged', { source: row.source, slot: row.slot })
  return row
}

export const logFood = (food: Food, grams: number, slot: MealSlot, day = today()) => log(foodLog(food, grams, slot, day))

export const logRecipe = (recipe: Recipe, foods: Map<string, Food>, portions: number, slot: MealSlot, day = today()) => log(recipeLog(recipe, foods, portions, slot, day))

export const logMeal = (meal: Meal, foods: Map<string, Food>, portions: number, slot: MealSlot, day = today()) => log(mealLog(meal, foods, portions, slot, day))

export const logEstimate = (name: string, n: Nutrients, slot: MealSlot, day = today()) => log(estimateLog(name, n, slot, day))

export function undoLog(id: string) {
  state().remove('log', id)
  if (useSettings.getState().health) deleteMeal(id).catch(() => undefined)
}

// Recipes

/** Imported ingredient lines to foods (shared/rules.ts). Unknown ones are saved as own foods without values. */
export function ingredientsFromItems(items: ImportItem[], foods: Map<string, Food>) {
  const { ingredients, newFoods } = sharedIngredients(items, alive(state().food), foods)
  if (newFoods.length) state().putMany('food', newFoods)
  return ingredients
}

/** Saves an imported recipe (link or Chefkoch) into the book. Returns its id. */
export function saveImported(draft: ImportedRecipe, foods: Map<string, Food>, from: 'link' | 'chefkoch') {
  const id = newId()
  track('recipe_added', { source: from })
  saveRecipe(recipeFromImport(draft, id, ingredientsFromItems(draft.items, foods)))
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
  if (shouldRemember(food, state().food)) state().put('food', food)
}
