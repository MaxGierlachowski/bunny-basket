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

// Buddy's chat since build 9: one endless conversation per person, stored on the server (api.md: /api/buddy).

export type BuddySource = { url: string; title: string }

/** What a message shows besides its text. Actions and confirmations change state when the person taps them. */
/** One line of a confirmation, written by the server from the stored input and the current records. */
export type BuddyDetail = { label: string; from?: string; to?: string }

export type BuddyPart =
  | { type: 'recipes'; recipeIds: string[] }
  | { type: 'sources'; sources: BuddySource[] }
  | { type: 'action'; id: string; label: string; state: 'done' | 'undone' }
  /** details: what changes, with old and new value. preview: the full content (a recipe from the web), shown on request. */
  | { type: 'confirm'; id: string; label: string; details?: BuddyDetail[]; preview?: string; images?: string[]; expiresAt: string; state: 'pending' | 'done' | 'declined' | 'expired' | 'failed'; result?: string }
  | { type: 'notice'; text: string }

/** What Buddy is doing while it answers. */
export type BuddyActivity = 'thinking' | 'search' | 'read' | 'tools'

export type BuddyStatus = 'done' | 'queued' | 'running' | 'failed' | 'stopped'

export type BuddyMessage = {
  id: string
  /** Order in the conversation, given by the server. */
  seq: number
  role: 'user' | 'assistant'
  text: string
  parts: BuddyPart[]
  status: BuddyStatus
  activity: BuddyActivity | null
  createdAt: string
}

/**
 * A page of the conversation (ascending by seq) or the changes since a cursor. epoch changes when the history is
 * deleted: then the app drops what it cached. webSearch: whether the connected provider can search the web; provider:
 * the connected one, so the app can say why Google does not search.
 */
export type BuddyPage = { epoch: string; rev: number; messages: BuddyMessage[]; more: boolean; webSearch: boolean; provider?: AiProvider }

/** Sending: clientId makes a repeated send (lost answer, second tap) return the same message instead of a second one. */
export type BuddySend = { clientId: string; text: string; today: string; lang?: 'de' | 'en' }

/**
 * Providers whose own API can search the web with the person's key, also Claude behind an own address (LiteLLM passes
 * Anthropic's API through). Mistral and other models at own addresses cannot. Google can, but
 * its terms require grounded results to be shown unchanged together with its search suggestions; Buddy hands search
 * results to the chat model, which rewrites them, so Google gets no web search.
 */
export const searchesWeb = (ai: Pick<AiSettings, 'provider' | 'model' | 'baseUrl'>) =>
  ai.baseUrl ? /claude|anthropic|sonnet|opus|haiku/i.test(ai.model ?? '') : ['openai', 'anthropic'].includes(ai.provider ?? 'openai')
