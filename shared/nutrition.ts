import type { Food, Ingredient, Macros, Nutrients, Profile, Recipe } from './types.ts'

export const zero: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

export function add(a: Nutrients, b: Nutrients): Nutrients {
  return { kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat }
}

export function scale(n: Nutrients, factor: number): Nutrients {
  return { kcal: n.kcal * factor, protein: n.protein * factor, carbs: n.carbs * factor, fat: n.fat * factor }
}

export function round(n: Nutrients): Nutrients {
  return { kcal: Math.round(n.kcal), protein: Math.round(n.protein), carbs: Math.round(n.carbs), fat: Math.round(n.fat) }
}

/** Sum of all ingredients. Unknown foods count as zero, the caller shows them as missing. */
export function nutrientsOf(ingredients: Ingredient[], foods: Map<string, Food>): Nutrients {
  return ingredients.reduce((sum, { foodId, grams }) => {
    const food = foods.get(foodId)
    return food ? add(sum, scale(food.per100, grams / 100)) : sum
  }, zero)
}

/** Nutrients of one portion of a recipe that makes `servings` portions. */
export function perPortion(ingredients: Ingredient[], servings: number, foods: Map<string, Food>): Nutrients {
  return scale(nutrientsOf(ingredients, foods), 1 / Math.max(servings, 1))
}

/** An ingredient the kcal cannot count: no nutrients known, or the amount is still open. A pinch (up to 5 g) does not matter. */
export function isUncounted({ grams }: Ingredient, food?: Food) {
  const hasValues = (food?.per100.kcal ?? 0) > 0
  return grams ? !hasValues && grams > 5 : hasValues || food?.source !== 'bls'
}

/**
 * One portion of a recipe. Uses the ingredients when every one of them is known with values,
 * otherwise what the recipe source says (Chefkoch), otherwise the sum of what is known.
 */
export function recipePortion(recipe: Pick<Recipe, 'ingredients' | 'servings' | 'nutrition'>, foods: Map<string, Food>): Nutrients {
  const complete = recipe.ingredients.length > 0 && !recipe.ingredients.some((i) => isUncounted(i, foods.get(i.foodId)))
  if (!complete && recipe.nutrition) return recipe.nutrition
  return perPortion(recipe.ingredients, recipe.servings, foods)
}

const ACTIVITY = { wenig: 1.2, leicht: 1.375, mittel: 1.55, sehr: 1.725 }
const AIM = { abnehmen: -400, halten: 0, zunehmen: 300 }

/** Daily kcal goal from Mifflin St Jeor, rounded to 50. */
export function goalFor(body: NonNullable<Profile['body']>) {
  const base = 10 * body.weightKg + 6.25 * body.heightCm - 5 * body.age + (body.sex === 'm' ? 5 : -161)
  return Math.round((base * ACTIVITY[body.activity] + AIM[body.aim]) / 50) * 50
}

/** Gram targets from the kcal goal and the macro split (protein and carbs 4 kcal/g, fat 9 kcal/g). */
export function macroGrams(goalKcal: number, macros: Macros) {
  return {
    protein: Math.round((goalKcal * macros.protein) / 100 / 4),
    carbs: Math.round((goalKcal * macros.carbs) / 100 / 4),
    fat: Math.round((goalKcal * macros.fat) / 100 / 9),
  }
}
