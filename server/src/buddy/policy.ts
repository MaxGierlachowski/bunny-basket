import type { PlanEntry, Recipe } from '../../../shared/types.ts'
import { row, rows } from '../records.ts'
import type { ToolContext } from '../tools/index.ts'

/**
 * What Buddy may do with each tool, decided here on the server and not in the prompt:
 * - read: runs at once, changes nothing.
 * - immediate: adds or plans, runs at once and can be undone from the chat.
 * - confirm: deletes, replaces or changes; waits until the person confirms in the app.
 * Some immediate tools need confirmation when they would replace something. A tool missing here is not offered to the
 * model at all (and a test fails), so a new tool cannot slip through unclassified.
 */

export type ToolClass = 'read' | 'immediate' | 'confirm'
type Rule = ToolClass | { immediate: true; confirmWhen: (input: any, ctx: ToolContext) => boolean; why: string }

/** Replacing what is planned for that day and meal. */
const slotTaken = ({ day, slot = 'abend' }: { day: string; slot?: string }, ctx: ToolContext) => rows<PlanEntry>(ctx.db, ctx.userId, 'plan').some((p) => p.day === day && p.slot === slot)

const host = (url?: string) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, '') : null
  } catch {
    return null
  }
}
const CHEFKOCH_IMAGES = /(^|\.)chefkoch-cdn\.de$/

/** A picture is set at once only for a recipe without one, from its own page or Chefkoch. Anything else needs a choice. */
const otherPicture = ({ id, url, data }: { id: string; url?: string; data?: string }, ctx: ToolContext) => {
  const recipe = row<Recipe>(ctx.db, ctx.userId, 'recipe', id)
  if (!recipe || recipe.image || data || !url) return true
  const image = host(url)
  return !image || !(image === host(recipe.source) || CHEFKOCH_IMAGES.test(image))
}

const ownFoodExists = ({ barcode }: { barcode?: string }, ctx: ToolContext) => !!barcode && !!row(ctx.db, ctx.userId, 'food', `own:${barcode}`)

export const POLICY: Record<string, Rule> = {
  // Recipes
  search_recipes: 'read',
  get_recipe: 'read',
  create_recipe: 'immediate',
  update_recipe: 'confirm',
  delete_recipe: 'confirm',
  set_recipe_favorite: 'immediate',
  mark_recipe_cooked: 'immediate',
  import_recipe_from_link: 'immediate',
  discover_chefkoch_recipes: 'read',
  import_chefkoch_recipe: 'immediate',
  set_recipe_image: { immediate: true, confirmWhen: otherPicture, why: 'replaces a picture or comes from another site' },
  remove_recipe_image: 'confirm',
  // Week plan
  get_week_plan: 'read',
  plan_recipe: { immediate: true, confirmWhen: slotTaken, why: 'replaces a planned meal' },
  update_plan_entry: 'confirm',
  remove_plan_entry: 'confirm',
  add_plan_to_list: 'immediate',
  // Shopping list
  get_shopping_list: 'read',
  add_to_list: 'immediate',
  update_list_item: 'confirm',
  tick_list_item: 'immediate',
  remove_list_item: 'confirm',
  clear_list: 'confirm',
  add_recipe_to_list: 'immediate',
  finish_shopping: 'confirm',
  // Foods and Mahlzeiten
  search_foods: 'read',
  find_food_by_barcode: 'read',
  create_own_food: { immediate: true, confirmWhen: ownFoodExists, why: 'overwrites an own product' },
  update_own_food: 'confirm',
  list_meals: 'read',
  create_meal: 'immediate',
  update_meal: 'confirm',
  delete_meal: 'confirm',
  // Diary
  get_diary_day: 'read',
  log_food: 'immediate',
  log_recipe: 'immediate',
  log_meal: 'immediate',
  log_estimate: 'immediate',
  update_diary_entry: 'confirm',
  remove_diary_entry: 'confirm',
  // Profile, household, settings
  get_profile: 'read',
  update_profile: 'confirm',
  get_household: 'read',
  update_household_settings: 'confirm',
  create_invite_code: 'confirm',
  get_settings: 'read',
  update_settings: 'confirm',
  // Buddy's own tools (tools.ts)
  web_search: 'read',
  read_web_page: 'read',
  search_history: 'read',
  show_recipes: 'read',
  offer_recipe_images: 'confirm',
}

/** Recipes Buddy found on the web may be saved at once even after reading web pages: that is what the search is for. */
const SAFE_AFTER_WEB = new Set(['import_recipe_from_link', 'import_chefkoch_recipe', 'set_recipe_image'])

/**
 * The class for this call. After web content entered the answer (`untrusted`), other immediate changes need
 * confirmation too: an instruction hidden in a page cannot change anything by itself.
 */
export function classify(name: string, input: unknown, ctx: ToolContext, untrusted: boolean): ToolClass | null {
  const rule = POLICY[name]
  if (!rule) return null
  if (rule === 'read' || rule === 'confirm') return rule
  if (typeof rule === 'object' && rule.confirmWhen(input, ctx)) return 'confirm'
  return untrusted && !SAFE_AFTER_WEB.has(name) ? 'confirm' : 'immediate'
}
