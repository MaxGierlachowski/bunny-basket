import type { MealSlot, Nutrients, RecipeCategory } from './types.ts'

/** The person's own LLM key and model. Sent with every AI request, never stored on the server. */
export type AiSettings = { key: string; model?: string; baseUrl?: string }

export const DEFAULT_MODEL = 'gpt-6.1-terra'
export const DEFAULT_TRANSCRIBE_MODEL = 'gpt-transcribe'

export type ChatMessage = { role: 'user' | 'assistant'; content: string }

/** Things Buddy suggests. Nothing changes until the person taps the button on the widget. */
export type BuddyWidget =
  | { type: 'recipes'; recipeIds: string[] }
  | { type: 'plan'; recipeId: string; day: string; slot: MealSlot; portions: number; addToList: boolean }
  | { type: 'list'; items: { name: string; grams?: number }[] }
  | { type: 'log'; entry: Nutrients & { name: string; slot: MealSlot; day: string } }
  | { type: 'recipe'; recipe: { name: string; servings: number; category: RecipeCategory; ingredients: string[]; steps: string[] } }

export type BuddyRequest = { ai: AiSettings; messages: ChatMessage[]; today: string }
export type BuddyResponse = { reply: string; widgets: BuddyWidget[] }

export type Estimate = Nutrients & { name: string; grams: number }
