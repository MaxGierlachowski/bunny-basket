import { AsyncLocalStorage } from 'node:async_hooks'
import { LEGACY_FOODS } from '../../shared/catalog.ts'
import { BLS_FOODS } from '../../shared/foods.ts'
import { isShared, type Kind } from '../../shared/sync.ts'
import type { Food } from '../../shared/types.ts'
import type { Db } from './db.ts'
import { applyChanges, ensureUser } from './households.ts'
import { assertLive } from './live.ts'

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

/**
 * Time for a server write to a record. It must win over the stored record it was based on, also when a phone
 * with a clock ahead wrote that one (sync keeps the newer updatedAt), so it is at least 1 ms after it.
 */
export function stampFor(db: Db, userId: string, kind: Kind, id: string) {
  const stored = db.prepare('SELECT updated_at FROM records WHERE scope = ? AND kind = ? AND id = ?').get(scopeOf(db, userId, kind), kind, id) as { updated_at: string } | undefined
  const time = now()
  const after = stored ? Date.parse(stored.updated_at) + 1 : 0
  return after > Date.parse(time) ? new Date(after).toISOString() : time
}

/** A record a server write changed: how it was before (null: did not exist or was deleted) and the time it got. */
export type Written = { kind: Kind; id: string; before: unknown; after: string }

const journal = new AsyncLocalStorage<Written[]>()

/** Runs fn and lists every record it wrote, for undo. Concurrent runs of other people do not mix in. */
export async function recording<T>(fn: () => Promise<T> | T) {
  const written: Written[] = []
  const result = await journal.run(written, fn)
  return { result, written }
}

function write(db: Db, userId: string, kind: Kind, changes: { id: string; deleted?: boolean; data: unknown }[]) {
  assertLive()
  const log = journal.getStore()
  const stamped = changes.map((c) => ({ kind, ...c, updatedAt: stampFor(db, userId, kind, c.id) }))
  const before = log ? stamped.map((c) => row(db, userId, kind, c.id) ?? null) : []
  applyChanges(db, userId, stamped)
  stamped.forEach((c, i) => {
    if (!log) return
    const earlier = log.find((w) => w.kind === kind && w.id === c.id)
    if (earlier) earlier.after = c.updatedAt
    else log.push({ kind, id: c.id, before: before[i], after: c.updatedAt })
  })
}

/** Writes whole records (the app also always writes the whole record). */
export function put(db: Db, userId: string, kind: Kind, values: { id: string }[]) {
  write(db, userId, kind, values.map((data) => ({ id: data.id, data })))
}

/** Deletes records the way the app does: a deleted marker that syncs. */
export function remove(db: Db, userId: string, kind: Kind, ids: string[]) {
  write(db, userId, kind, ids.map((id) => ({ id, deleted: true, data: null })))
}

/** Time of the stored record (also deleted ones), to see whether it changed since. */
export function stampOf(db: Db, userId: string, kind: Kind, id: string) {
  const found = db.prepare('SELECT updated_at FROM records WHERE scope = ? AND kind = ? AND id = ?').get(scopeOf(db, userId, kind), kind, id) as { updated_at: string } | undefined
  return found?.updated_at ?? null
}

const BASE_FOODS = [...LEGACY_FOODS, ...BLS_FOODS]

/** The food database (BLS) plus the household's own and scanned foods, as in the app. */
export function foodMap(db: Db, userId: string) {
  return new Map<string, Food>([...BASE_FOODS, ...rows<Food>(db, userId, 'food')].map((f) => [f.id, f]))
}

/** Everyone who wrote the record, or null when it was written before that was kept. */
export function writersOf(db: Db, userId: string, kind: Kind, id: string) {
  const found = db.prepare('SELECT writers FROM records WHERE scope = ? AND kind = ? AND id = ?').get(scopeOf(db, userId, kind), kind, id) as { writers: string | null } | undefined
  return found?.writers ? (JSON.parse(found.writers) as string[]) : null
}
