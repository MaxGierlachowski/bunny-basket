import type { MealSlot, Nutrients, RecipeCategory } from './types.ts'

export type AiProvider = 'openai' | 'anthropic' | 'google' | 'mistral' | 'custom'

/**
 * The person's own LLM key and model. Since build 9 it is stored encrypted with the account on the server and requests
 * carry no key. Builds up to 8 still send it with every request (`ai`); the server uses it then and stores nothing.
 */
export type AiSettings = { key: string; provider?: AiProvider; model?: string; baseUrl?: string }

/** The two stored connections: Buddy (also voice and descriptions) and an own model for photos. */
export type AiUse = 'buddy' | 'photos'
export const AI_USES: AiUse[] = ['buddy', 'photos']

/** What the API tells about a stored connection. Never the key, only its last four characters. */
export type AiConnection = { provider: AiProvider; model?: string; baseUrl?: string; hint: string; usable: boolean }
/** available: the server can store keys at all (its secret is set). usable: the key can be read (false after the secret changed). */
export type AiConnections = { available: boolean; buddy: AiConnection | null; photos: AiConnection | null }
/** Saving a connection. Without key only the model may change; another provider or address needs the key again. */
export type AiConnectionInput = { provider: AiProvider; model?: string; baseUrl?: string; key?: string }

/** Error codes of the stored connections, for the app to show the right next step. */
export const AI_KEY_CODES = { missing: 'AI_KEY_MISSING', unreadable: 'AI_KEY_UNREADABLE', required: 'AI_KEY_REQUIRED', unavailable: 'AI_KEYS_UNAVAILABLE' } as const

/** Providers with an OpenAI compatible chat API. Speech to text only works with OpenAI. */
export const PROVIDERS: Record<AiProvider, { label: string; baseUrl: string; model: string; keyHint: string }> = {
  openai: { label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', model: 'gpt-6.1-terra', keyHint: 'sk-...' },
  anthropic: { label: 'Anthropic', baseUrl: 'https://api.anthropic.com/v1', model: 'claude-sonnet-5-5', keyHint: 'sk-ant-...' },
  google: { label: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-flash-latest', keyHint: 'AIza...' },
  mistral: { label: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-medium-latest', keyHint: '' },
  custom: { label: 'Eigene Adresse', baseUrl: '', model: '', keyHint: '' },
}

export const DEFAULT_MODEL = PROVIDERS.openai.model

/** Address and model a request goes to. */
export function aiTarget(ai: Pick<AiSettings, 'provider' | 'model' | 'baseUrl'>) {
  const provider = PROVIDERS[ai.provider ?? 'openai']
  return { baseUrl: (ai.baseUrl || provider.baseUrl || PROVIDERS.openai.baseUrl).replace(/\/+$/, ''), model: ai.model || provider.model || DEFAULT_MODEL }
}
export const DEFAULT_TRANSCRIBE_MODEL = 'gpt-transcribe'

/** Speech to text needs OpenAI or an own OpenAI compatible address. */
export const canTranscribe = (ai: Pick<AiSettings, 'provider' | 'baseUrl'>) => (ai.provider ?? 'openai') === 'openai' || !!ai.baseUrl

export type ChatMessage = { role: 'user' | 'assistant'; content: string }

/** Things Buddy suggests. Nothing changes until the person taps the button on the widget. */
export type BuddyWidget =
  | { type: 'recipes'; recipeIds: string[] }
  | { type: 'plan'; recipeId: string; day: string; slot: MealSlot; portions: number; addToList: boolean }
  | { type: 'list'; items: { name: string; grams?: number }[] }
  | { type: 'log'; entry: Nutrients & { name: string; slot: MealSlot; day: string } }
  | { type: 'recipe'; recipe: { name: string; servings: number; category: RecipeCategory; ingredients: string[]; steps: string[] } }

/** lang: the app's language; Buddy answers in it (German when missing, for older apps). */
export type BuddyRequest = { ai?: AiSettings; messages: ChatMessage[]; today: string; lang?: 'de' | 'en' }
export type BuddyResponse = { reply: string; widgets: BuddyWidget[] }

export type Estimate = Nutrients & { name: string; grams: number }
/** Values per 100 g or ml as printed on a pack. */
export type LabelValues = Nutrients & { name?: string; brand?: string; unit: 'g' | 'ml' }
