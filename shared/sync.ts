/** Sync protocol between app and server: last write wins per record, a server cursor for pulls. */

/** Shared with everyone in the household. Everything else stays with the person. */
export const SHARED_KINDS = ['food', 'recipe', 'meal', 'plan', 'list', 'household'] as const
/** setting: account preferences (prefs.ts). */
export const PERSONAL_KINDS = ['log', 'profile', 'setting'] as const
export const KINDS = [...SHARED_KINDS, ...PERSONAL_KINDS] as const
/**
 * Kinds the published builds up to 8 know. They send no `kinds` with a sync and get only these: they would keep an
 * unknown kind as a stray part of their store. Newer apps list what they understand.
 */
export const OLD_APP_KINDS = ['food', 'recipe', 'meal', 'plan', 'list', 'household', 'log', 'profile'] as const

export type Kind = (typeof KINDS)[number]

export type SyncRecord = {
  kind: Kind
  id: string
  /** ISO time of the last local change. The newer one wins. */
  updatedAt: string
  deleted?: boolean
  data: unknown
}

/** kinds: what the app understands (missing in builds up to 8: OLD_APP_KINDS). */
export type SyncRequest = { cursor: number; changes: SyncRecord[]; kinds?: Kind[] }

export type SyncResponse = { cursor: number; householdId: string; records: SyncRecord[] }

export const isShared = (kind: Kind) => (SHARED_KINDS as readonly string[]).includes(kind)
