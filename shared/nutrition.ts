import type { Food, Ingredient, Nutrients } from './types.ts'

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
