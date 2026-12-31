import type { z } from 'zod'
import { shortName } from '../../../shared/foods.ts'
import { itemFromLine } from '../../../shared/ingredients.ts'
import { isUncounted, recipePortion, round } from '../../../shared/nutrition.ts'
import { ingredientsFromItems, shouldRemember } from '../../../shared/rules.ts'
import type { Food, Ingredient, Recipe } from '../../../shared/types.ts'
import { ensureUser } from '../households.ts'
import { productByBarcode } from '../products.ts'
import { foodMap, put, row, rows } from '../records.ts'
import { notFound, type ToolContext, type ingredient } from './registry.ts'

export const householdOf = (ctx: ToolContext) => ensureUser(ctx.db, ctx.userId)

/** A food by id: the BLS, the household's own foods, or an Open Food Facts product ("off:<barcode>"), which is then kept like the app does. */
export async function findFood(ctx: ToolContext, id: string, foods = foodMap(ctx.db, ctx.userId)) {
  const known = foods.get(id)
  if (known) return known
  const barcode = /^off:(\d{6,14})$/.exec(id)?.[1]
  const product = barcode ? await productByBarcode(barcode).catch(() => null) : null
  if (!product) notFound('Food', id, 'Use search_foods or find_food_by_barcode for valid food ids.')
  remember(ctx, product, foods)
  return product
}

export function remember(ctx: ToolContext, food: Food, foods: Map<string, Food>) {
  if (shouldRemember(food, foods)) put(ctx.db, ctx.userId, 'food', [food])
  foods.set(food.id, food)
}

/** Ingredient inputs to ingredients. Lines are matched like Buddy's and imported recipes; unknown foods become own foods without values. */
export async function toIngredients(ctx: ToolContext, inputs: z.infer<typeof ingredient>[]) {
  const foods = foodMap(ctx.db, ctx.userId)
  const own = rows<Food>(ctx.db, ctx.userId, 'food')
  const result: Ingredient[] = []
  for (const input of inputs) {
    if (typeof input === 'string') {
      const { ingredients, newFoods } = ingredientsFromItems([itemFromLine(input)], own, foods)
      for (const food of newFoods) {
        remember(ctx, food, foods)
        own.push(food)
      }
      result.push(...ingredients)
    } else {
      await findFood(ctx, input.foodId, foods)
      result.push({ foodId: input.foodId, grams: input.grams, ...(input.text && { text: input.text }) })
    }
  }
  return result
}

export function getRecipe(ctx: ToolContext, id: string) {
  return row<Recipe>(ctx.db, ctx.userId, 'recipe', id) ?? notFound('Recipe', id, 'Use search_recipes for valid recipe ids.')
}

/** Ingredients with their food names, and whether the kcal can count them. */
export const ingredientView = (ingredients: Ingredient[], foods: Map<string, Food>) =>
  ingredients.map((i) => {
    const food = foods.get(i.foodId)
    return { foodId: i.foodId, food: food ? shortName(food) : null, grams: i.grams, text: i.text ?? null, counted: !isUncounted(i, food) }
  })

export const recipeView = (recipe: Recipe, foods: Map<string, Food>) => ({
  ...recipe,
  ingredients: ingredientView(recipe.ingredients, foods),
  perPortion: round(recipePortion(recipe, foods)),
})

export const recipeListItem = (recipe: Recipe, foods: Map<string, Food>) => ({
  id: recipe.id,
  name: recipe.name,
  category: recipe.category,
  servings: recipe.servings,
  minutes: recipe.minutes ?? null,
  favorite: !!recipe.favorite,
  cookedAt: recipe.cookedAt ?? null,
  kcalPerPortion: Math.round(recipePortion(recipe, foods).kcal),
})

/** Partial update: fields that are not given stay, null removes an optional field. */
export function patch<T extends object>(current: T, changes: Record<string, unknown>): T {
  const next = { ...current } as Record<string, unknown>
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) continue
    if (value === null) delete next[key]
    else next[key] = value
  }
  return next as T
}

/** Today in Austria, where the app's people live. Agents should still pass the day they mean. */
export const viennaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date())

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
