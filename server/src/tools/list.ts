import { z } from 'zod'
import { STORES, sortByRoute, type StoreId } from '../../../shared/aisles.ts'
import { bestFood, shortName } from '../../../shared/foods.ts'
import { DEFAULT_HOUSEHOLD, addItems, finishTrip, tick, type NewItem } from '../../../shared/rules.ts'
import { planToList } from '../../../shared/shopping.ts'
import type { HouseholdSettings, ListItem } from '../../../shared/types.ts'
import { foodMap, now, put, remove, row, rows } from '../records.ts'
import { findFood, getRecipe, patch } from './common.ts'
import { ToolError, department, grams, id, notFound, portions, tool, type ToolContext } from './registry.ts'

export const household = (ctx: ToolContext) => row<HouseholdSettings>(ctx.db, ctx.userId, 'household', 'settings') ?? DEFAULT_HOUSEHOLD

const list = (ctx: ToolContext) => rows<ListItem>(ctx.db, ctx.userId, 'list')

const getItem = (ctx: ToolContext, itemId: string) =>
  row<ListItem>(ctx.db, ctx.userId, 'list', itemId) ?? notFound('List item', itemId, 'Use get_shopping_list for valid item ids.')

const view = (item: ListItem) => ({ id: item.id, name: item.name, grams: item.grams ?? null, note: item.note ?? null, department: item.department, done: item.done, fromRecipe: !!item.recipe })

/** Adds items; an open item for the same thing gets the amounts added up. */
export function addToList(ctx: ToolContext, items: NewItem[]) {
  const added = addItems(list(ctx), items, ctx.userId)
  put(ctx.db, ctx.userId, 'list', added)
  return added
}

export const listTools = [
  tool({
    name: 'get_shopping_list',
    title: 'Read the shopping list',
    description: "The household's shopping list in the walking order of the chosen store: open items by department, then what is already in the cart (done).",
    input: z.object({}),
    readOnly: true,
    run: (_, ctx) => {
      const settings = household(ctx)
      const store = STORES[settings.store as StoreId] ?? STORES.billa
      return { store: store.name, items: sortByRoute(list(ctx), settings.route ?? store.route).map(view) }
    },
  }),
  tool({
    name: 'add_to_list',
    title: 'Add to the shopping list',
    description: 'Adds items to the shopping list. Give a foodId (from search_foods or find_food_by_barcode) or a name; the department is found from the food. An open item for the same thing gets the amounts added up.',
    input: z.object({
      items: z.array(z.object({ name: z.string().trim().min(1).max(80).optional(), foodId: id.optional(), grams: grams.optional(), note: z.string().max(40).optional() })).min(1).max(100),
    }),
    run: async ({ items }, ctx) => {
      const foods = foodMap(ctx.db, ctx.userId)
      const added: NewItem[] = []
      for (const item of items) {
        if (item.foodId) {
          const food = await findFood(ctx, item.foodId, foods)
          added.push({ foodId: food.id, name: item.name ?? shortName(food), department: food.department, grams: item.grams, note: item.note })
        } else if (item.name) {
          added.push({ name: item.name, department: bestFood(item.name)?.department ?? 'sonstiges', grams: item.grams, note: item.note })
        } else throw new ToolError('Every item needs a name or a foodId.')
      }
      return addToList(ctx, added).map(view)
    },
  }),
  tool({
    name: 'update_list_item',
    title: 'Change a list item',
    description: 'Changes name, amount, note or department of an item; what you leave out stays. null removes the amount or the note.',
    input: z.object({ id, name: z.string().trim().min(1).max(80).optional(), grams: grams.nullable().optional(), note: z.string().max(40).nullable().optional(), department: department.optional() }),
    idempotent: true,
    run: ({ id, ...changes }, ctx) => {
      const item = patch(getItem(ctx, id), changes)
      put(ctx.db, ctx.userId, 'list', [item])
      return view(item)
    },
  }),
  tool({
    name: 'tick_list_item',
    title: 'Tick off a list item',
    description: 'Puts an item into the cart (done: true) or back onto the list (done: false). The order of ticking teaches the store route when shopping is finished.',
    input: z.object({ id, done: z.boolean().default(true) }),
    idempotent: true,
    run: ({ id, done }, ctx) => {
      const item = tick(getItem(ctx, id), done, now())
      put(ctx.db, ctx.userId, 'list', [item])
      return view(item)
    },
  }),
  tool({
    name: 'remove_list_item',
    title: 'Remove a list item',
    description: 'Takes an item off the list ("Von der Liste nehmen").',
    input: z.object({ id }),
    destructive: true,
    idempotent: true,
    run: ({ id }, ctx) => {
      const item = getItem(ctx, id)
      remove(ctx.db, ctx.userId, 'list', [id])
      return { removed: item.name }
    },
  }),
  tool({
    name: 'clear_list',
    title: 'Clear the list',
    description: 'onlyDone: true removes what is in the cart ("Erledigte entfernen"); false empties the whole list ("Liste leeren"). Unlike finish_shopping it does not learn the route.',
    input: z.object({ onlyDone: z.boolean() }),
    destructive: true,
    idempotent: true,
    run: ({ onlyDone }, ctx) => {
      const gone = list(ctx).filter((i) => !onlyDone || i.done)
      remove(ctx.db, ctx.userId, 'list', gone.map((i) => i.id))
      return { removed: gone.length }
    },
  }),
  tool({
    name: 'add_recipe_to_list',
    title: "Put a recipe's ingredients on the list",
    description: 'Puts the ingredients of a recipe onto the shopping list, scaled to the portions (default: the portions the recipe makes).',
    input: z.object({ recipeId: id, portions: portions.optional() }),
    run: ({ recipeId, portions }, ctx) => {
      const recipe = getRecipe(ctx, recipeId)
      const items = planToList([{ id: '', day: '', slot: 'abend', recipeId, portions: portions ?? recipe.servings }], new Map([[recipeId, recipe]]), foodMap(ctx.db, ctx.userId))
      return addToList(ctx, items.map(({ id, name, department, grams }) => ({ foodId: id, name, department, grams, recipe: true }))).map(view)
    },
  }),
  tool({
    name: 'finish_shopping',
    title: 'Finish shopping',
    description: 'Einkauf abschließen: removes everything in the cart (done items). With five or more ticked off items it learns the walking order of the store from the order they were ticked.',
    input: z.object({}),
    destructive: true,
    run: (_, ctx) => {
      const { bought, settings } = finishTrip(list(ctx), row<HouseholdSettings>(ctx.db, ctx.userId, 'household', 'settings'))
      if (settings) put(ctx.db, ctx.userId, 'household', [settings])
      remove(ctx.db, ctx.userId, 'list', bought.map((i) => i.id))
      return { bought: bought.length, learnedRoute: settings?.route ?? null }
    },
  }),
]
