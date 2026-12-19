import type { Food, ListItem, PlanEntry, Recipe } from './types.ts'
import { shortName } from './foods.ts'

/**
 * Ingredients of planned recipes as list items, same foods merged and scaled to the planned portions.
 * Ids are the food ids, so adding the week twice updates the amounts instead of doubling the rows.
 */
export function planToList(plan: PlanEntry[], recipes: Map<string, Recipe>, foods: Map<string, Food>): ListItem[] {
  const grams = new Map<string, number>()
  for (const entry of plan) {
    const recipe = recipes.get(entry.recipeId)
    if (!recipe) continue
    for (const { foodId, grams: g } of recipe.ingredients) {
      grams.set(foodId, (grams.get(foodId) ?? 0) + (g * entry.portions) / recipe.servings)
    }
  }
  return [...grams].flatMap(([foodId, g]) => {
    const food = foods.get(foodId)
    return food ? [{ id: foodId, name: shortName(food, true), grams: Math.ceil(g), department: food.department, done: false }] : []
  })
}

/** Adds new items to the list; an open item for the same food gets the amounts added up. */
export function mergeIntoList(list: ListItem[], added: ListItem[]): ListItem[] {
  const result = list.map((item) => ({ ...item }))
  for (const item of added) {
    const open = result.find((i) => i.id === item.id && !i.done)
    if (open) open.grams = (open.grams ?? 0) + (item.grams ?? 0)
    else result.push(item)
  }
  return result
}
