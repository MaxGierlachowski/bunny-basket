import { randomBytes, randomUUID } from 'node:crypto'
import { OLD_APP_KINDS, isShared, type Kind, type SyncRecord, type SyncResponse } from '../../shared/sync.ts'
import type { Db } from './db.ts'
import { sweepImages } from './images.ts'
import { assertLive } from './live.ts'

const now = () => new Date().toISOString()
const INVITE_DAYS = 7

/** Creates the user and a household of their own on first contact. Returns the household id. */
export function ensureUser(db: Db, userId: string) {
  assertLive()
  const row = db.prepare('SELECT household_id FROM household_members WHERE user_id = ?').get(userId) as { household_id: string } | undefined
  if (row) return row.household_id
  const householdId = randomUUID()
  db.prepare('INSERT OR IGNORE INTO users (id, created_at) VALUES (?, ?)').run(userId, now())
  db.prepare('INSERT INTO households (id, created_at) VALUES (?, ?)').run(householdId, now())
  db.prepare('INSERT INTO household_members (household_id, user_id) VALUES (?, ?)').run(householdId, userId)
  return householdId
}

export function setName(db: Db, userId: string, name: string) {
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, userId)
}

export function members(db: Db, householdId: string) {
  return db
    .prepare('SELECT u.id, u.name FROM household_members m JOIN users u ON u.id = m.user_id WHERE m.household_id = ? ORDER BY u.created_at')
    .all(householdId) as { id: string; name: string }[]
}

/** A short code to share, e.g. "K7Q2MX". Letters that look alike are left out. */
export function createInvite(db: Db, householdId: string) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const code = [...randomBytes(6)].map((b) => alphabet[b % alphabet.length]).join('')
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString()
  db.prepare('DELETE FROM invites WHERE expires_at < ?').run(now())
  db.prepare('INSERT INTO invites (code, household_id, expires_at) VALUES (?, ?, ?)').run(code, householdId, expiresAt)
  return { code, expiresAt }
}

/** Removes the user from their household and deletes it when nobody is left (its records, invites and pictures with it). */
function leave(db: Db, userId: string) {
  const householdId = ensureUser(db, userId)
  db.prepare('DELETE FROM household_members WHERE user_id = ?').run(userId)
  if (members(db, householdId).length === 0) {
    db.prepare('DELETE FROM records WHERE scope = ?').run(householdId)
    db.prepare('DELETE FROM households WHERE id = ?').run(householdId)
  }
}

/** Joins the household behind the code. Returns the new household id, or null for an unknown or expired code. */
export function joinHousehold(db: Db, userId: string, code: string) {
  const invite = db.prepare('SELECT household_id FROM invites WHERE code = ? AND expires_at > ?').get(code.trim().toUpperCase(), now()) as
    | { household_id: string }
    | undefined
  if (!invite) return null
  if (ensureUser(db, userId) === invite.household_id) return invite.household_id
  leave(db, userId)
  db.prepare('INSERT INTO household_members (household_id, user_id) VALUES (?, ?)').run(invite.household_id, userId)
  return invite.household_id
}

/** Deletes everything we keep about the user. */
export function deleteUser(db: Db, userId: string) {
  leave(db, userId)
  db.prepare('DELETE FROM records WHERE scope = ?').run(`u:${userId}`)
  db.prepare('DELETE FROM ai_keys WHERE user_id = ?').run(userId)
  for (const table of ['buddy_messages', 'buddy_state', 'buddy_actions']) db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId)
  db.prepare('DELETE FROM users WHERE id = ?').run(userId)
}

const scopeOf = (record: SyncRecord, userId: string, householdId: string) => (isShared(record.kind) ? householdId : `u:${userId}`)

/** Writes the changes, newer wins. Shared kinds go to the household, the rest stays with the user. Returns the household id. */
export function applyChanges(db: Db, userId: string, changes: SyncRecord[]) {
  const householdId = ensureUser(db, userId)
  const existing = db.prepare('SELECT updated_at, writers FROM records WHERE scope = ? AND kind = ? AND id = ?')
  // writers: everyone who ever wrote the record (Buddy treats records others wrote as content from outside)
  const upsert = db.prepare(`
    INSERT INTO records (scope, kind, id, data, updated_at, deleted, rev, writers) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (scope, kind, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at, deleted = excluded.deleted, rev = excluded.rev, writers = excluded.writers
  `)
  let rev = (db.prepare('SELECT coalesce(max(rev), 0) AS rev FROM records').get() as { rev: number }).rev
  db.exec('BEGIN')
  try {
    for (const change of changes) {
      const scope = scopeOf(change, userId, householdId)
      const row = existing.get(scope, change.kind, change.id) as { updated_at: string; writers: string | null } | undefined
      if (row && row.updated_at >= change.updatedAt) continue
      const writers = [...new Set([...JSON.parse(row?.writers ?? '[]'), userId])]
      upsert.run(scope, change.kind, change.id, JSON.stringify(change.data ?? null), change.updatedAt, change.deleted ? 1 : 0, ++rev, JSON.stringify(writers))
    }
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
  // A recipe that got another picture or was deleted lets go of the picture stored for it
  sweepImages(db, householdId, changes.filter((c) => c.kind === 'recipe').map((c) => c.id))
  return householdId
}

/** Applies the changes and returns everything the user may see that changed after the cursor, of the kinds the app knows. */
export function sync(db: Db, userId: string, cursor: number, changes: SyncRecord[], kinds: readonly Kind[] = OLD_APP_KINDS): SyncResponse {
  const householdId = applyChanges(db, userId, changes)
  const rows = db
    .prepare('SELECT kind, id, data, updated_at, deleted, rev FROM records WHERE scope IN (?, ?) AND rev > ? ORDER BY rev')
    .all(householdId, `u:${userId}`, cursor) as { kind: SyncRecord['kind']; id: string; data: string; updated_at: string; deleted: number; rev: number }[]
  return {
    cursor: rows.at(-1)?.rev ?? cursor,
    householdId,
    records: rows.filter((r) => kinds.includes(r.kind)).map((r) => ({ kind: r.kind, id: r.id, updatedAt: r.updated_at, deleted: !!r.deleted, data: JSON.parse(r.data) })),
  }
}

/** Current, not deleted records of one kind the user can see (for Buddy's tools). */
export function recordsOf<T>(db: Db, userId: string, kind: SyncRecord['kind']) {
  const householdId = ensureUser(db, userId)
  const scope = isShared(kind) ? householdId : `u:${userId}`
  const rows = db.prepare('SELECT data FROM records WHERE scope = ? AND kind = ? AND deleted = 0').all(scope, kind) as { data: string }[]
  return rows.map((r) => JSON.parse(r.data) as T)
}
