import { z } from 'zod'
import { isWater } from '../../../shared/foods.ts'
import { add, macroGrams, round, scale, zero } from '../../../shared/nutrition.ts'
import { DEFAULT_PROFILE, estimateLog, foodLog, logEntry, mealLog, newId, recipeLog, type LogDraft } from '../../../shared/rules.ts'
import type { LogEntry, Meal, MealSlot, Profile } from '../../../shared/types.ts'
import { foodMap, put, remove, row, rows } from '../records.ts'
import { findFood, getRecipe } from './common.ts'
import { ToolError, day, grams, id, notFound, nutrients, portions, slot, tool, type ToolContext } from './registry.ts'

/** The food diary is personal: only the person's own entries, never the household's. */

const SLOTS: MealSlot[] = ['fruehstueck', 'mittag', 'abend', 'snack']
const NO_WATER = 'Bunny Basket does not track water or drinking. Bunny Sip does that.'

export const profileOf = (ctx: ToolContext) => row<Profile>(ctx.db, ctx.userId, 'profile', 'me') ?? DEFAULT_PROFILE

const getEntry = (ctx: ToolContext, entryId: string) =>
  row<LogEntry>(ctx.db, ctx.userId, 'log', entryId) ?? notFound('Diary entry', entryId, 'Use get_diary_day for valid entry ids.')

function log(ctx: ToolContext, draft: LogDraft) {
  if (isWater(draft.name)) throw new ToolError(NO_WATER)
  const entry = logEntry(draft, newId(), ctx.userId)
  put(ctx.db, ctx.userId, 'log', [entry])
  return entry
}

export const diaryTools = [
  tool({
    name: 'get_diary_day',
    title: 'Read a diary day',
    description: "The person's food diary for one day (default today, Austrian time): entries by meal, totals, the kcal goal and macro targets in grams.",
    input: z.object({ day: day.optional() }),
    readOnly: true,
    run: ({ day }, ctx) => {
      const date = day ?? ctx.today()
      const entries = rows<LogEntry>(ctx.db, ctx.userId, 'log')
        .filter((e) => e.day === date)
        .sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot))
      const total = round(entries.reduce(add, zero))
      const profile = profileOf(ctx)
      return { day: date, entries, total, goalKcal: profile.goalKcal, targets: macroGrams(profile.goalKcal, profile.macros), kcalLeft: profile.goalKcal - total.kcal }
    },
  }),
  tool({
    name: 'log_food',
    title: 'Log a food',
    description: 'Logs grams (ml) of a food or product (id from search_foods or find_food_by_barcode) into the diary.',
    input: z.object({ foodId: id, grams, slot, day: day.optional() }),
    run: async ({ foodId, grams, slot, day }, ctx) => log(ctx, foodLog(await findFood(ctx, foodId), grams, slot, day ?? ctx.today())),
  }),
  tool({
    name: 'log_recipe',
    title: 'Log a recipe',
    description: 'Logs portions of a recipe from the book into the diary.',
    input: z.object({ recipeId: id, portions: portions.default(1), slot, day: day.optional() }),
    run: ({ recipeId, portions, slot, day }, ctx) => log(ctx, recipeLog(getRecipe(ctx, recipeId), foodMap(ctx.db, ctx.userId), portions, slot, day ?? ctx.today())),
  }),
  tool({
    name: 'log_meal',
    title: 'Log a Mahlzeit',
    description: 'Logs portions of a saved Mahlzeit (id from list_meals) into the diary.',
    input: z.object({ mealId: id, portions: portions.default(1), slot, day: day.optional() }),
    run: ({ mealId, portions, slot, day }, ctx) => {
      const meal = row<Meal>(ctx.db, ctx.userId, 'meal', mealId) ?? notFound('Mahlzeit', mealId, 'Use list_meals for valid ids.')
      return log(ctx, mealLog(meal, foodMap(ctx.db, ctx.userId), portions, slot, day ?? ctx.today()))
    },
  }),
  tool({
    name: 'log_estimate',
    title: 'Log an estimate',
    description: 'Logs food with estimated nutrients for the whole portion ("Schnell eintragen"), e.g. a restaurant meal. Not for water or drinks without calories.',
    input: z.object({ name: z.string().trim().min(1).max(80), ...nutrients, slot, day: day.optional() }),
    run: ({ name, slot, day, ...n }, ctx) => log(ctx, estimateLog(name, n, slot, day ?? ctx.today())),
  }),
  tool({
    name: 'update_diary_entry',
    title: 'Change a diary entry',
    description: 'Changes day, meal or amount (grams for products, portions for recipes and Mahlzeiten: nutrients scale along). For estimates, name and nutrients can be changed too. What you leave out stays.',
    input: z.object({
      id,
      day: day.optional(),
      slot: slot.optional(),
      amount: z.number().positive().max(10_000).optional(),
      name: z.string().trim().min(1).max(80).optional(),
      ...Object.fromEntries(Object.entries(nutrients).map(([k, v]) => [k, v.optional()])) as { [K in keyof typeof nutrients]: z.ZodOptional<(typeof nutrients)[K]> },
    }),
    idempotent: true,
    run: ({ id, day, slot, amount, name, ...n }, ctx) => {
      let entry = getEntry(ctx, id)
      const estimate = entry.source === 'schaetzung'
      if (!estimate && (name !== undefined || Object.values(n).some((v) => v !== undefined))) {
        throw new ToolError('Name and nutrients can only be changed for estimates. Change the amount instead, or remove the entry and log it again.')
      }
      if (amount !== undefined) {
        if (estimate || !entry.amount) throw new ToolError('This entry has no amount to change. Change its nutrients instead.')
        entry = { ...entry, ...round(scale(entry, amount / entry.amount)), amount }
      }
      entry = { ...entry, ...(day && { day }), ...(slot && { slot }), ...(name && { name }), ...Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined)) }
      if (isWater(entry.name)) throw new ToolError(NO_WATER)
      put(ctx.db, ctx.userId, 'log', [entry])
      return entry
    },
  }),
  tool({
    name: 'remove_diary_entry',
    title: 'Remove a diary entry',
    description: 'Deletes an entry from the diary.',
    input: z.object({ id }),
    destructive: true,
    idempotent: true,
    run: ({ id }, ctx) => {
      const entry = getEntry(ctx, id)
      remove(ctx.db, ctx.userId, 'log', [id])
      return { removed: entry.name, day: entry.day }
    },
  }),
]
