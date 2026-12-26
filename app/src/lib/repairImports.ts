import { slug } from '@shared/catalog.ts'
import { isEnglishUnit } from '@shared/english.ts'
import { itemFromLine } from '@shared/ingredients.ts'
import type { Food, Ingredient } from '@shared/types.ts'
import { alive, useApp } from '@/store'
import { ingredientsFromItems } from './actions'

const isEmptyImport = (food?: Food) => !!food && food.id === `own-${slug(food.name)}` && !food.barcode && Object.values(food.per100).every((n) => n === 0)

/** "/4 cup honey", "1/2 cups sugar" or "Teaspoon salt": foods the link import made before it knew fractions and English units. */
const isBroken = (food?: Food) => isEmptyImport(food) && (/^\d*\/\d/.test(food!.name) || (/\s/.test(food!.name) && isEnglishUnit(food!.name.split(/\s/)[0])))

/** Reads the line again. An amount the import cannot tell stays as the person set it, only the old 100 g guess goes. */
function reread(ingredient: Ingredient): Ingredient[] {
  if (!ingredient.text) return [ingredient]
  return ingredientsFromItems([itemFromLine(ingredient.text)], new Map(Object.entries(useApp.getState().food).filter(([, f]) => !f.deleted))).map((next) => ({
    ...next,
    grams: next.grams || (ingredient.grams === 100 ? 0 : ingredient.grams),
  }))
}

/** Reads the ingredients of wrongly imported recipes again and removes the foods that import made up. */
export function repairImports() {
  const { food, recipe, meal, putMany } = useApp.getState()
  const inMeals = new Set(alive(meal).flatMap((m) => m.ingredients.map((i) => i.foodId)))
  const broken = alive(food).filter((f) => isBroken(f) && !inMeals.has(f.id))
  if (!broken.length) return
  // Out of the way first, the new names must not match them
  for (const { id } of broken) useApp.getState().remove('food', id)

  const brokenIds = new Set(broken.map((f) => f.id))
  const affected = alive(recipe).filter((r) => r.ingredients.some((i) => brokenIds.has(i.foodId)))
  putMany('recipe', affected.map((r) => ({ ...r, ingredients: r.ingredients.flatMap(reread) })))

  // Other foods without values from the same recipes ("Bone-in spiral ham (...)") that nothing uses any more
  const now = useApp.getState()
  const used = new Set([...inMeals, ...alive(now.recipe).flatMap((r) => r.ingredients.map((i) => i.foodId))])
  const before = new Set(affected.flatMap((r) => r.ingredients.map((i) => i.foodId)))
  for (const id of before) if (isEmptyImport(now.food[id]) && !now.food[id].deleted && !used.has(id)) now.remove('food', id)
}
