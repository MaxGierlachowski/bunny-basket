import { z } from 'zod'
import { searchFoods, shortName } from '../../../shared/foods.ts'
import { nutrientsOf, round } from '../../../shared/nutrition.ts'
import { newId } from '../../../shared/rules.ts'
import type { Food, Meal } from '../../../shared/types.ts'
import { productByBarcode, searchProducts } from '../products.ts'
import { foodMap, put, remove, row, rows } from '../records.ts'
import { ingredientView, patch, toIngredients } from './common.ts'
import { ToolError, department, id, ingredient, notFound, per100, tool, type ToolContext } from './registry.ts'

const foodView = (f: Food) => ({
  id: f.id,
  name: shortName(f),
  brand: f.brand ?? null,
  source: f.source ?? 'bls',
  per100: f.per100,
  unit: f.unit ?? 'g',
  department: f.department,
  quantity: f.quantity ?? null,
  barcode: f.barcode ?? null,
})

const barcode = z.string().regex(/^\d{6,14}$/, '6 to 14 digits')

const getMeal = (ctx: ToolContext, mealId: string) => row<Meal>(ctx.db, ctx.userId, 'meal', mealId) ?? notFound('Mahlzeit', mealId, 'Use list_meals for valid ids.')

const mealView = (meal: Meal, foods: Map<string, Food>) => ({ ...meal, ingredients: ingredientView(meal.ingredients, foods), perPortion: round(nutrientsOf(meal.ingredients, foods)) })

const foodFields = {
  name: z.string().trim().min(1).max(120),
  per100,
  unit: z.enum(['g', 'ml']).describe('ml for liquids: then per100 is per 100 ml'),
  brand: z.string().trim().max(80),
  department,
}

export const foodTools = [
  tool({
    name: 'search_foods',
    title: 'Search foods and products',
    description: "Foods for recipes, the list and the diary: the household's own products and the German food database (BLS) first, then brand products from Open Food Facts. Nutrients are per 100 g (ml).",
    input: z.object({ query: z.string().trim().min(2).max(80), products: z.boolean().default(true).describe('Also search Open Food Facts brand products') }),
    readOnly: true,
    openWorld: true,
    run: async ({ query, products }, ctx) => {
      const local = searchFoods(query, rows<Food>(ctx.db, ctx.userId, 'food'), 20)
      const online = products && query.length >= 3 ? await searchProducts(query).catch(() => []) : []
      const brands = online.filter((f) => !local.some((l) => l.id === f.id || (l.barcode && l.barcode === f.barcode)))
      return [...local, ...brands.slice(0, 20)].map(foodView)
    },
  }),
  tool({
    name: 'find_food_by_barcode',
    title: 'Find a product by barcode',
    description: "A product by its EAN barcode: the household's own product with that barcode first, else Open Food Facts.",
    input: z.object({ barcode }),
    readOnly: true,
    openWorld: true,
    run: async ({ barcode }, ctx) => {
      const known = rows<Food>(ctx.db, ctx.userId, 'food').filter((f) => f.barcode === barcode)
      const food = known.find((f) => f.source === 'own') ?? known[0] ?? (await productByBarcode(barcode).catch(() => null))
      if (!food) throw new ToolError(`No product with barcode ${barcode}. Create it with create_own_food (values from the pack).`)
      return foodView(food)
    },
  }),
  tool({
    name: 'create_own_food',
    title: 'Create an own product',
    description: 'A product that is not in the database, or corrected values for a barcode ("Eigenes Produkt"). With a barcode it replaces wrong Open Food Facts values for that barcode in this household.',
    input: z.object({ ...foodFields, unit: foodFields.unit.default('g'), brand: foodFields.brand.optional(), department: department.default('sonstiges'), barcode: barcode.optional() }),
    run: ({ name, per100, unit, brand, department, barcode }, ctx) => {
      const food: Food = { id: barcode ? `own:${barcode}` : `own-${newId()}`, name, source: 'own', department: department as Food['department'], per100, ...(brand && { brand }), ...(barcode && { barcode }), ...(unit === 'ml' && { unit: 'ml' as const }) }
      put(ctx.db, ctx.userId, 'food', [food])
      return foodView(food)
    },
  }),
  tool({
    name: 'update_own_food',
    title: 'Change an own product',
    description: 'Changes an own product (source "own"); what you leave out stays. For a database or Open Food Facts product create an own one with create_own_food instead.',
    input: z.object({ id, name: foodFields.name.optional(), per100: per100.optional(), unit: foodFields.unit.optional(), brand: foodFields.brand.nullable().optional(), department: department.optional() }),
    idempotent: true,
    run: ({ id, unit, ...changes }, ctx) => {
      const food = foodMap(ctx.db, ctx.userId).get(id)
      if (food?.source !== 'own') throw new ToolError(food ? `"${id}" is not an own product. Use create_own_food to make a corrected copy.` : `Food "${id}" not found. Use search_foods for valid ids.`)
      const updated = patch(food, { ...changes, unit: unit && (unit === 'ml' ? 'ml' : null) })
      put(ctx.db, ctx.userId, 'food', [updated])
      return foodView(updated)
    },
  }),
  tool({
    name: 'list_meals',
    title: 'List Mahlzeiten',
    description: 'Saved Mahlzeiten: fixed sets of ingredients for one portion (e.g. a breakfast) with nutrients per portion.',
    input: z.object({}),
    readOnly: true,
    run: (_, ctx) => {
      const foods = foodMap(ctx.db, ctx.userId)
      return rows<Meal>(ctx.db, ctx.userId, 'meal').map((m) => mealView(m, foods))
    },
  }),
  tool({
    name: 'create_meal',
    title: 'Create a Mahlzeit',
    description: 'Saves a Mahlzeit: ingredients for one portion, as lines like "60 g Haferflocken" or { foodId, grams }.',
    input: z.object({ name: z.string().trim().min(1).max(80), ingredients: z.array(ingredient).min(1).max(50), emoji: z.string().max(16).optional() }),
    run: async ({ ingredients, ...input }, ctx) => {
      const meal: Meal = { id: newId(), ...input, ingredients: await toIngredients(ctx, ingredients) }
      put(ctx.db, ctx.userId, 'meal', [meal])
      return mealView(meal, foodMap(ctx.db, ctx.userId))
    },
  }),
  tool({
    name: 'update_meal',
    title: 'Change a Mahlzeit',
    description: 'Changes name, ingredients (replaces the whole list) or emoji; what you leave out stays.',
    input: z.object({ id, name: z.string().trim().min(1).max(80).optional(), ingredients: z.array(ingredient).min(1).max(50).optional(), emoji: z.string().max(16).nullable().optional() }),
    idempotent: true,
    run: async ({ id, ingredients, ...changes }, ctx) => {
      const meal = patch(getMeal(ctx, id), { ...changes, ingredients: ingredients && (await toIngredients(ctx, ingredients)) })
      put(ctx.db, ctx.userId, 'meal', [meal])
      return mealView(meal, foodMap(ctx.db, ctx.userId))
    },
  }),
  tool({
    name: 'delete_meal',
    title: 'Delete a Mahlzeit',
    description: 'Deletes a saved Mahlzeit. Diary entries logged from it stay.',
    input: z.object({ id }),
    destructive: true,
    idempotent: true,
    run: ({ id }, ctx) => {
      const meal = getMeal(ctx, id)
      remove(ctx.db, ctx.userId, 'meal', [id])
      return { deleted: meal.name }
    },
  }),
]
