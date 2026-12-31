import { z } from 'zod'
import { simplify } from '../../../shared/foods.ts'
import type { ImportedRecipe } from '../../../shared/ingredients.ts'
import { ingredientsFromItems, newId, recipeFromImport } from '../../../shared/rules.ts'
import type { Food, Recipe } from '../../../shared/types.ts'
import { chefkochRecipe, discover } from '../chefkoch.ts'
import { ImageError, imageFromBase64, imageFromUrl, saveImage } from '../images.ts'
import { BlockedAddress } from '../net.ts'
import { importRecipe } from '../recipeImport.ts'
import { foodMap, now, put, remove, rows } from '../records.ts'
import { getRecipe, householdOf, patch, recipeListItem, recipeView, remember, toIngredients } from './common.ts'
import { ToolError, id, ingredient, tool, type ToolContext } from './registry.ts'

const category = z.enum(['alltag', 'prep', 'fruehstueck', 'snack']).describe('alltag (everyday), prep (meal prep), fruehstueck (breakfast), snack')
const fields = {
  name: z.string().trim().min(1).max(120),
  servings: z.number().int().min(1).max(50).describe('Portions the recipe makes'),
  category,
  ingredients: z.array(ingredient).max(100).describe('Lines like "200 g Mehl" or { foodId, grams } from search_foods'),
  steps: z.array(z.string().trim().min(1).max(2000)).max(100),
  minutes: z.number().int().min(1).max(2000),
  freezable: z.boolean().describe('Meal prep that keeps in the freezer'),
  emoji: z.string().max(16),
  source: z.url().max(500).describe('Where the recipe comes from'),
}

/** Saves a recipe read from a link or Chefkoch, as the app does after "Übernehmen". */
function saveImport(ctx: ToolContext, draft: ImportedRecipe) {
  const foods = foodMap(ctx.db, ctx.userId)
  const { ingredients, newFoods } = ingredientsFromItems(draft.items, rows<Food>(ctx.db, ctx.userId, 'food'), foods)
  for (const food of newFoods) remember(ctx, food, foods)
  const recipe = recipeFromImport(draft, newId(), ingredients)
  put(ctx.db, ctx.userId, 'recipe', [recipe])
  return recipeView(recipe, foods)
}

export const recipeTools = [
  tool({
    name: 'search_recipes',
    title: 'Search recipes',
    description: 'Recipes in the household recipe book with kcal per portion. Without a query it lists all (up to 100). Filter by category or favourites.',
    input: z.object({ query: z.string().max(80).optional(), category: category.optional(), favoritesOnly: z.boolean().optional() }),
    readOnly: true,
    run: ({ query, category, favoritesOnly }, ctx) => {
      const foods = foodMap(ctx.db, ctx.userId)
      const words = simplify(query ?? '').split(' ').filter(Boolean)
      return rows<Recipe>(ctx.db, ctx.userId, 'recipe')
        .filter((r) => words.every((w) => simplify(r.name).includes(w)) && (!category || r.category === category) && (!favoritesOnly || r.favorite))
        .sort((a, b) => a.name.localeCompare(b.name, 'de'))
        .slice(0, 100)
        .map((r) => recipeListItem(r, foods))
    },
  }),
  tool({
    name: 'get_recipe',
    title: 'Read a recipe',
    description: 'One recipe with ingredients (food, grams, the original line), steps, nutrients per portion and image link.',
    input: z.object({ id }),
    readOnly: true,
    run: ({ id }, ctx) => recipeView(getRecipe(ctx, id), foodMap(ctx.db, ctx.userId)),
  }),
  tool({
    name: 'create_recipe',
    title: 'Create a recipe',
    description: 'Adds a recipe to the household book. Ingredients are lines like "200 g Mehl" (matched to foods, unknown ones become own foods without values) or { foodId, grams }. Set a picture afterwards with set_recipe_image.',
    input: z.object({ ...fields, servings: fields.servings.default(2), category: category.default('alltag'), ingredients: fields.ingredients.default([]), steps: fields.steps.default([]), minutes: fields.minutes.optional(), freezable: fields.freezable.optional(), emoji: fields.emoji.optional(), source: fields.source.optional() }),
    run: async ({ ingredients, ...input }, ctx) => {
      const recipe: Recipe = { id: newId(), ...input, ingredients: await toIngredients(ctx, ingredients) }
      put(ctx.db, ctx.userId, 'recipe', [recipe])
      return recipeView(recipe, foodMap(ctx.db, ctx.userId))
    },
  }),
  tool({
    name: 'update_recipe',
    title: 'Change a recipe',
    description: 'Changes only the fields you give, the rest stays. ingredients and steps replace the whole list. null removes minutes, freezable, emoji or source.',
    input: z.object({
      id,
      name: fields.name.optional(),
      servings: fields.servings.optional(),
      category: category.optional(),
      ingredients: fields.ingredients.optional(),
      steps: fields.steps.optional(),
      minutes: fields.minutes.nullable().optional(),
      freezable: fields.freezable.nullable().optional(),
      emoji: fields.emoji.nullable().optional(),
      source: fields.source.nullable().optional(),
    }),
    idempotent: true,
    run: async ({ id, ingredients, ...changes }, ctx) => {
      const recipe = patch(getRecipe(ctx, id), { ...changes, ingredients: ingredients && (await toIngredients(ctx, ingredients)) })
      put(ctx.db, ctx.userId, 'recipe', [recipe])
      return recipeView(recipe, foodMap(ctx.db, ctx.userId))
    },
  }),
  tool({
    name: 'delete_recipe',
    title: 'Delete a recipe',
    description: 'Removes the recipe from the household book for everyone in the household, with its stored picture. Planned meals of it stay in the plan.',
    input: z.object({ id }),
    destructive: true,
    idempotent: true,
    run: ({ id }, ctx) => {
      const recipe = getRecipe(ctx, id)
      remove(ctx.db, ctx.userId, 'recipe', [id])
      return { deleted: recipe.name }
    },
  }),
  tool({
    name: 'set_recipe_favorite',
    title: 'Mark as favourite',
    description: 'Marks a recipe as favourite (heart) or not.',
    input: z.object({ id, favorite: z.boolean() }),
    idempotent: true,
    run: ({ id, favorite }, ctx) => {
      const recipe = { ...getRecipe(ctx, id), favorite }
      put(ctx.db, ctx.userId, 'recipe', [recipe])
      return recipeListItem(recipe, foodMap(ctx.db, ctx.userId))
    },
  }),
  tool({
    name: 'mark_recipe_cooked',
    title: 'Mark as cooked',
    description: 'Records that the recipe was just cooked ("Fertig gekocht"). To also count what the person ate, call log_recipe.',
    input: z.object({ id }),
    run: ({ id }, ctx) => {
      const recipe = { ...getRecipe(ctx, id), cookedAt: now() }
      put(ctx.db, ctx.userId, 'recipe', [recipe])
      return recipeListItem(recipe, foodMap(ctx.db, ctx.userId))
    },
  }),
  tool({
    name: 'import_recipe_from_link',
    title: 'Import a recipe from a link',
    description: 'Reads the recipe on a public https page (schema.org recipe, as most recipe sites have; Chefkoch links too) and saves it to the book.',
    input: z.object({ url: z.url().startsWith('https://').max(2000) }),
    openWorld: true,
    run: async ({ url }, ctx) => {
      const draft = await importRecipe(url, ctx.net).catch((error) => {
        if (error instanceof BlockedAddress) throw new ToolError(`This address cannot be loaded: ${error.message}.`)
        return null
      })
      if (!draft) throw new ToolError('No recipe found on this page. Copy the recipe text and use create_recipe instead.')
      return saveImport(ctx, draft)
    },
  }),
  tool({
    name: 'discover_chefkoch_recipes',
    title: 'Discover Chefkoch recipes',
    description: 'Popular Chefkoch recipes, or recipes for a search, with picture, minutes, kcal per portion and rating. Page with offset (20 per page). Import one with import_chefkoch_recipe.',
    input: z.object({ query: z.string().max(80).optional(), offset: z.number().int().min(0).max(1000).optional() }),
    readOnly: true,
    openWorld: true,
    run: async ({ query, offset }) => discover((query ?? '').trim(), offset ?? 0).catch(() => {
      throw new ToolError('Chefkoch did not answer. Try again in a moment.')
    }),
  }),
  tool({
    name: 'import_chefkoch_recipe',
    title: 'Import a Chefkoch recipe',
    description: 'Saves a Chefkoch recipe (id from discover_chefkoch_recipes) to the book, with amounts and Chefkoch nutrients.',
    input: z.object({ chefkochId: z.string().regex(/^\d{1,20}$/, 'Digits only') }),
    openWorld: true,
    run: async ({ chefkochId }, ctx) => {
      const draft = await chefkochRecipe(chefkochId).catch(() => null)
      if (!draft) throw new ToolError(`Chefkoch recipe "${chefkochId}" not found. Use discover_chefkoch_recipes for valid ids.`)
      return saveImport(ctx, draft)
    },
  }),
  tool({
    name: 'set_recipe_image',
    title: 'Set a recipe picture',
    description: 'Sets the picture of a recipe from a public https image address or base64 data (JPEG, PNG or WebP, at most 4 MB). The server keeps its own copy; the old picture is replaced.',
    input: z.object({
      id,
      url: z.url().startsWith('https://').max(2000).optional().describe('Public https address of the image'),
      data: z.string().max(6_000_000).optional().describe('Base64 image, with or without a data: prefix'),
    }),
    destructive: true,
    openWorld: true,
    run: async ({ id, url, data }, ctx) => {
      if (!url === !data) throw new ToolError('Give either url or data, not both and not neither.')
      const recipe = getRecipe(ctx, id)
      const image = await (url ? imageFromUrl(url, ctx.net) : Promise.resolve().then(() => imageFromBase64(data!))).catch((error) => {
        if (error instanceof ImageError || error instanceof BlockedAddress) throw new ToolError(`${error.message}.`)
        throw new ToolError('The image could not be loaded. Check the address or send the image as base64 data.')
      })
      let stored: string
      try {
        stored = saveImage(ctx.db, householdOf(ctx), id, image, ctx.publicUrl)
      } catch (error) {
        throw error instanceof ImageError ? new ToolError(`${error.message}.`) : error
      }
      const updated = { ...recipe, image: stored }
      put(ctx.db, ctx.userId, 'recipe', [updated])
      return { id, image: updated.image }
    },
  }),
  tool({
    name: 'remove_recipe_image',
    title: 'Remove a recipe picture',
    description: 'Removes the picture of a recipe. A picture stored by the server is deleted.',
    input: z.object({ id }),
    destructive: true,
    idempotent: true,
    run: ({ id }, ctx) => {
      const recipe = patch(getRecipe(ctx, id), { image: null })
      put(ctx.db, ctx.userId, 'recipe', [recipe])
      return { id, image: null }
    },
  }),
]
