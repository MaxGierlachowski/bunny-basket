import { createHash, randomBytes } from 'node:crypto'
import { slug } from '../../shared/catalog.ts'
import { bestFood, simplify } from '../../shared/foods.ts'
import type { ListItem } from '../../shared/types.ts'
import type { Db } from './db.ts'
import { applyChanges, ensureUser } from './households.ts'
import { now, stampFor } from './records.ts'

/**
 * Personal tokens, one per user and kind, only the hash is stored.
 * "list" (bb_…) is for scripts like a Bring or Google Keep sync and opens /api/v1, "mcp" (bbm_…) is for AI agents and opens /mcp.
 * Neither opens anything else.
 */

export type TokenKind = 'list' | 'mcp'
const PREFIX: Record<TokenKind, string> = { list: 'bb_', mcp: 'bbm_' }
const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export const tokenKind = (token: string): TokenKind | null => (token.startsWith(PREFIX.mcp) ? 'mcp' : token.startsWith(PREFIX.list) ? 'list' : null)

export type TokenInfo = { hint: string; createdAt: string; lastUsedAt: string | null }

export function tokenInfo(db: Db, userId: string, kind: TokenKind = 'list') {
  const row = db.prepare('SELECT hint, created_at, last_used_at FROM api_tokens WHERE user_id = ? AND kind = ?').get(userId, kind) as
    | { hint: string; created_at: string; last_used_at: string | null }
    | undefined
  return row ? ({ hint: row.hint, createdAt: row.created_at, lastUsedAt: row.last_used_at } satisfies TokenInfo) : null
}

/** Creates a new token and replaces the old one of that kind. The plain token is only returned here, never again. */
export function createToken(db: Db, userId: string, kind: TokenKind = 'list') {
  ensureUser(db, userId)
  const token = PREFIX[kind] + randomBytes(32).toString('base64url')
  const hint = `${token.slice(0, PREFIX[kind].length + 4)}…${token.slice(-4)}`
  db.prepare('INSERT OR REPLACE INTO api_tokens (user_id, kind, hash, hint, created_at) VALUES (?, ?, ?, ?, ?)').run(userId, kind, hash(token), hint, now())
  return { token, ...tokenInfo(db, userId, kind)! }
}

export function deleteToken(db: Db, userId: string, kind: TokenKind = 'list') {
  db.prepare('DELETE FROM api_tokens WHERE user_id = ? AND kind = ?').run(userId, kind)
}

/** The user behind a token of this kind, or null. */
export function userForToken(db: Db, token: string, kind: TokenKind) {
  if (tokenKind(token) !== kind) return null
  const row = db.prepare('SELECT user_id FROM api_tokens WHERE hash = ? AND kind = ?').get(hash(token), kind) as { user_id: string } | undefined
  if (!row) return null
  db.prepare('UPDATE api_tokens SET last_used_at = ? WHERE user_id = ? AND kind = ?').run(now(), row.user_id, kind)
  return row.user_id
}

// Shopping list for integrations

export type ApiItem = { id: string; name: string; note: string | null; done: boolean; updatedAt: string }
export type ItemChange = { id?: string; name?: string; note?: string; done?: boolean; deleted?: boolean }

function listRows(db: Db, userId: string) {
  const householdId = ensureUser(db, userId)
  const rows = db.prepare("SELECT data, updated_at FROM records WHERE scope = ? AND kind = 'list' AND deleted = 0").all(householdId) as {
    data: string
    updated_at: string
  }[]
  return rows.map((r) => ({ item: JSON.parse(r.data) as ListItem, updatedAt: r.updated_at }))
}

const readOrder = <T extends { done: boolean; name: string }>(items: T[]) =>
  items.sort((a, b) => Number(a.done) - Number(b.done) || a.name.localeCompare(b.name, 'de'))

/** Everything on the household's list, open items first. */
export function readList(db: Db, userId: string): ApiItem[] {
  return readOrder(listRows(db, userId).map(({ item, updatedAt }) => ({ id: item.id, name: item.name, note: item.note || null, done: item.done, updatedAt })))
}

/**
 * Adds, changes, ticks off or removes items. An item is found by id, else by name (case and umlauts ignored),
 * so a sync script can work with names alone. New items get their supermarket department from the food catalogue.
 */
export function writeList(db: Db, userId: string, changes: ItemChange[]) {
  // Open items first, so a name that is both open and ticked off finds the open one
  const items = readOrder(listRows(db, userId).map((r) => r.item))
  const records = changes.flatMap((change) => {
    const key = change.name ? simplify(change.name) : null
    const found = items.find((i) => i.id === change.id) ?? items.find((i) => key && simplify(i.name) === key)
    if (!found && (change.deleted || !change.name)) return []
    const id = found?.id ?? slug(change.name!)
    const updatedAt = stampFor(db, userId, 'list', id)
    const item: ListItem = found ? { ...found } : { id, name: change.name!.trim(), department: bestFood(change.name!)?.department ?? 'sonstiges', done: false, addedBy: userId }
    if (found && change.name) item.name = change.name.trim()
    if (change.note !== undefined) item.note = change.note || undefined
    if (change.done !== undefined) {
      item.doneAt = change.done && !item.done ? updatedAt : change.done ? item.doneAt : undefined
      item.done = change.done
    }
    if (!found) items.push(item)
    return [{ kind: 'list' as const, id: item.id, updatedAt, deleted: change.deleted, data: item }]
  })
  applyChanges(db, userId, records)
  return readList(db, userId)
}
