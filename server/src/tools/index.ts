import { diaryTools } from './diary.ts'
import { foodTools } from './foods.ts'
import { householdTools } from './household.ts'
import { listTools } from './list.ts'
import { planTools } from './plan.ts'
import { recipeTools } from './recipes.ts'
import { settingsTools } from './settings.ts'
import type { ToolDef } from './registry.ts'

export { ToolError, type ToolContext, type ToolDef } from './registry.ts'

/**
 * Every tool, by area. A new area (for example the person's preferences) is one more file and one more line here.
 * Tools return views made for the agent, never raw sync records or whole tables, so nothing stored for other reasons leaks.
 */
export const TOOLS: ToolDef[] = [...recipeTools, ...planTools, ...listTools, ...foodTools, ...diaryTools, ...householdTools, ...settingsTools]

const names = new Set(TOOLS.map((t) => t.name))
if (names.size !== TOOLS.length) throw new Error('Two tools share a name')
