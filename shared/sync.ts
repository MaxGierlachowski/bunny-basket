/** Sync protocol between app and server: last write wins per record, a server cursor for pulls. */

/** Shared with everyone in the household. Everything else stays with the person. */
export const SHARED_KINDS = ['food', 'recipe', 'meal', 'plan', 'list', 'household'] as const
export const PERSONAL_KINDS = ['log', 'profile'] as const
export const KINDS = [...SHARED_KINDS, ...PERSONAL_KINDS] as const

export type Kind = (typeof KINDS)[number]

export type SyncRecord = {
  kind: Kind
  id: string
  /** ISO time of the last local change. The newer one wins. */
  updatedAt: string
  deleted?: boolean
  data: unknown
}

export type SyncRequest = { cursor: number; changes: SyncRecord[] }

export type SyncResponse = { cursor: number; householdId: string; records: SyncRecord[] }

export const isShared = (kind: Kind) => (SHARED_KINDS as readonly string[]).includes(kind)
