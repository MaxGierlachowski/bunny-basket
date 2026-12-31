import { z } from 'zod'
import { recipePortion } from '../../../shared/nutrition.ts'
import { planEntry } from '../../../shared/rules.ts'
import { planToList } from '../../../shared/shopping.ts'
import type { Food, MealSlot, PlanEntry, Recipe } from '../../../shared/types.ts'
import { foodMap, put, remove, row, rows } from '../records.ts'
import type { ToolContext } from './registry.ts'
import { addDays, getRecipe } from './common.ts'
import { addToList } from './list.ts'
import { ToolError, day, id, notFound, portions, slot, tool } from './registry.ts'

const SLOTS: MealSlot[] = ['fruehstueck', 'mittag', 'abend', 'snack']

const getEntry = (ctx: ToolContext, entryId: string) =>
  row<PlanEntry>(ctx.db, ctx.userId, 'plan', entryId) ?? notFound('Plan entry', entryId, 'Use get_week_plan for valid entry ids.')

const inRange = (ctx: ToolContext, from: string | undefined, days: number) => {
  const start = from ?? ctx.today()
  const end = addDays(start, days - 1)
  return rows<PlanEntry>(ctx.db, ctx.userId, 'plan').filter((p) => p.day >= start && p.day <= end)
}

/** Ingredients of planned recipes onto the list, scaled to the planned portions, as "Woche auf die Liste" does. */
function planOntoList(ctx: ToolContext, entries: PlanEntry[], recipes: Map<string, Recipe>, foods: Map<string, Food>) {
  const items = planToList(entries, recipes, foods)
  addToList(ctx, items.map(({ id, name, department, grams }) => ({ foodId: id, name, department, grams, recipe: true })))
  return items.map(({ name, grams }) => ({ name, grams }))
}

export const planTools = [
  tool({
    name: 'get_week_plan',
    title: 'Read the week plan',
    description: 'Planned meals from a day on (default today, Austrian time) for a number of days (default 7), with recipe name and kcal per portion.',
    input: z.object({ from: day.optional(), days: z.number().int().min(1).max(31).optional() }),
    readOnly: true,
    run: ({ from, days }, ctx) => {
      const foods = foodMap(ctx.db, ctx.userId)
      const recipes = new Map(rows<Recipe>(ctx.db, ctx.userId, 'recipe').map((r) => [r.id, r]))
      return inRange(ctx, from, days ?? 7)
        .sort((a, b) => a.day.localeCompare(b.day) || SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot))
        .map((p) => {
          const recipe = recipes.get(p.recipeId)
          return { ...p, recipe: recipe?.name ?? null, kcalPerPortion: recipe ? Math.round(recipePortion(recipe, foods).kcal) : null }
        })
    },
  }),
  tool({
    name: 'plan_recipe',
    title: 'Plan a recipe',
    description: 'Plans a recipe for a day and meal. One recipe per day and meal: what was planned there is replaced and returned as `replaced` (check get_week_plan first if that matters). Like the app, the ingredients for these portions go onto the shopping list unless addToList is false.',
    input: z.object({ recipeId: id, day, slot: slot.default('abend'), portions: portions.default(2), addToList: z.boolean().default(true) }),
    destructive: true,
    run: ({ recipeId, day, slot, portions, addToList }, ctx) => {
      const recipe = getRecipe(ctx, recipeId)
      const plan = rows<PlanEntry>(ctx.db, ctx.userId, 'plan')
      const old = plan.find((p) => p.day === day && p.slot === slot)
      const entry = planEntry(plan, recipeId, day, slot, portions)
      put(ctx.db, ctx.userId, 'plan', [entry])
      const added = addToList ? planOntoList(ctx, [entry], new Map([[recipe.id, recipe]]), foodMap(ctx.db, ctx.userId)) : []
      const replaced = old ? { ...old, recipe: row<Recipe>(ctx.db, ctx.userId, 'recipe', old.recipeId)?.name ?? null } : null
      return { entry: { ...entry, recipe: recipe.name }, replaced, addedToList: added }
    },
  }),
  tool({
    name: 'update_plan_entry',
    title: 'Change a planned meal',
    description: 'Changes portions, recipe, day or meal of a planned entry; what you leave out stays. Moving onto a meal that is already planned is refused: remove that entry first.',
    input: z.object({ id, portions: portions.optional(), recipeId: id.optional(), day: day.optional(), slot: slot.optional() }),
    idempotent: true,
    run: ({ id, ...changes }, ctx) => {
      const entry = { ...getEntry(ctx, id), ...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) } as PlanEntry
      if (changes.recipeId) getRecipe(ctx, changes.recipeId)
      const taken = rows<PlanEntry>(ctx.db, ctx.userId, 'plan').find((p) => p.id !== id && p.day === entry.day && p.slot === entry.slot)
      if (taken) throw new ToolError(`${entry.day} ${entry.slot} is already planned (entry "${taken.id}"). Remove it with remove_plan_entry first, or use plan_recipe to replace it.`)
      put(ctx.db, ctx.userId, 'plan', [entry])
      return entry
    },
  }),
  tool({
    name: 'remove_plan_entry',
    title: 'Remove a planned meal',
    description: 'Takes a meal out of the plan ("Aus dem Plan nehmen"). The recipe stays in the book.',
    input: z.object({ id }),
    destructive: true,
    idempotent: true,
    run: ({ id }, ctx) => {
      getEntry(ctx, id)
      remove(ctx.db, ctx.userId, 'plan', [id])
      return { removed: id }
    },
  }),
  tool({
    name: 'add_plan_to_list',
    title: 'Put planned ingredients on the list',
    description: 'Puts the ingredients of planned meals onto the shopping list ("Woche auf die Liste"): same foods merged, scaled to the planned portions, added to open items of the same food. Give entryIds, or a range (default: 7 days from today).',
    input: z.object({ entryIds: z.array(id).max(100).optional(), from: day.optional(), days: z.number().int().min(1).max(31).optional() }),
    run: ({ entryIds, from, days }, ctx) => {
      const entries = entryIds ? entryIds.map((entryId) => getEntry(ctx, entryId)) : inRange(ctx, from, days ?? 7)
      if (!entries.length) throw new ToolError('Nothing is planned in this range. Use get_week_plan to see the plan.')
      const recipes = new Map(rows<Recipe>(ctx.db, ctx.userId, 'recipe').map((r) => [r.id, r]))
      return { added: planOntoList(ctx, entries, recipes, foodMap(ctx.db, ctx.userId)) }
    },
  }),
]
