import { LEGACY_FOODS } from '../../shared/catalog.ts'
import { BLS_FOODS } from '../../shared/foods.ts'
import { isShared, type Kind } from '../../shared/sync.ts'
import type { Food } from '../../shared/types.ts'
import type { Db } from './db.ts'
import { applyChanges, ensureUser } from './households.ts'

/** Server side writes (API tokens, MCP tools). They reach the app with its next sync, like any other change. */

// Strictly increasing, so two writes in the same millisecond still win over each other (sync keeps the newer updatedAt).
let last = 0
export const now = () => new Date((last = Math.max(Date.now(), last + 1))).toISOString()

const scopeOf = (db: Db, userId: string, kind: Kind) => (isShared(kind) ? ensureUser(db, userId) : `u:${userId}`)

/** Current, not deleted records of one kind the user can see. */
export function rows<T>(db: Db, userId: string, kind: Kind) {
  const list = db.prepare('SELECT data FROM records WHERE scope = ? AND kind = ? AND deleted = 0').all(scopeOf(db, userId, kind), kind) as { data: string }[]
  return list.map((r) => JSON.parse(r.data) as T)
}

/** One record, or undefined when it does not exist or is deleted. */
export function row<T>(db: Db, userId: string, kind: Kind, id: string) {
  const found = db.prepare('SELECT data FROM records WHERE scope = ? AND kind = ? AND id = ? AND deleted = 0').get(scopeOf(db, userId, kind), kind, id) as { data: string } | undefined
  return found ? (JSON.parse(found.data) as T) : undefined
}

/** Writes whole records (the app also always writes the whole record). */
export function put(db: Db, userId: string, kind: Kind, values: { id: string }[]) {
  const updatedAt = now()
  applyChanges(db, userId, values.map((data) => ({ kind, id: data.id, updatedAt, data })))
}

/** Deletes records the way the app does: a deleted marker that syncs. */
export function remove(db: Db, userId: string, kind: Kind, ids: string[]) {
  const updatedAt = now()
  applyChanges(db, userId, ids.map((id) => ({ kind, id, updatedAt, deleted: true, data: null })))
}

const BASE_FOODS = [...LEGACY_FOODS, ...BLS_FOODS]

/** The food database (BLS) plus the household's own and scanned foods, as in the app. */
export function foodMap(db: Db, userId: string) {
  return new Map<string, Food>([...BASE_FOODS, ...rows<Food>(db, userId, 'food')].map((f) => [f.id, f]))
}
