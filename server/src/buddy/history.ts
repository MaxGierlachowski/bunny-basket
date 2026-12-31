import { randomUUID } from 'node:crypto'
import type { BuddyActivity, BuddyMessage, BuddyPart, BuddyStatus } from '../../../shared/buddy.ts'
import { simplify } from '../../../shared/foods.ts'
import type { Db } from '../db.ts'
import { ensureUser } from '../households.ts'

/**
 * Buddy's conversation with one person, stored with the account. Every message stays; the model only gets the summary
 * and the recent part (context.ts). Nobody else, not even the household, can read it.
 */

type Row = { id: string; seq: number; role: 'user' | 'assistant'; text: string; parts: string; status: BuddyStatus; activity: BuddyActivity | null; created_at: string }

const COLUMNS = 'id, seq, role, text, parts, status, activity, created_at'

const toMessage = (r: Row): BuddyMessage => ({ id: r.id, seq: r.seq, role: r.role, text: r.text, parts: JSON.parse(r.parts), status: r.status, activity: r.activity, createdAt: r.created_at })

/** Grows with every change of any message: the cursor for "what changed since". */
const nextRev = (db: Db) => (db.prepare('SELECT coalesce(max(rev), 0) + 1 AS rev FROM buddy_messages').get() as { rev: number }).rev

export function state(db: Db, userId: string) {
  ensureUser(db, userId)
  db.prepare('INSERT OR IGNORE INTO buddy_state (user_id, epoch) VALUES (?, ?)').run(userId, randomUUID())
  return db.prepare('SELECT epoch, summary, summary_seq FROM buddy_state WHERE user_id = ?').get(userId) as { epoch: string; summary: string; summary_seq: number }
}

/** Adds a message at the end. The server gives the order, so two phones sending at once never mix it up. */
export function append(db: Db, userId: string, message: { role: BuddyMessage['role']; text: string; status?: BuddyStatus; clientId?: string }) {
  state(db, userId)
  const id = randomUUID()
  const { seq } = db.prepare('SELECT coalesce(max(seq), 0) + 1 AS seq FROM buddy_messages WHERE user_id = ?').get(userId) as { seq: number }
  db.prepare('INSERT INTO buddy_messages (id, user_id, seq, client_id, role, text, status, created_at, rev) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, userId, seq, message.clientId ?? null, message.role, message.text, message.status ?? 'done', new Date().toISOString(), nextRev(db),
  )
  return byId(db, userId, id)!
}

/** The person's message and the placeholder for Buddy's reply, together or not at all. */
export function sendTurn(db: Db, userId: string, text: string, clientId: string) {
  db.exec('BEGIN')
  try {
    const turn = { message: append(db, userId, { role: 'user', text, clientId }), reply: append(db, userId, { role: 'assistant', text: '', status: 'queued' }) }
    db.exec('COMMIT')
    return turn
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function byId(db: Db, userId: string, id: string) {
  const row = db.prepare(`SELECT ${COLUMNS} FROM buddy_messages WHERE user_id = ? AND id = ?`).get(userId, id) as Row | undefined
  return row ? toMessage(row) : null
}

export const byClientId = (db: Db, userId: string, clientId: string) => {
  const row = db.prepare(`SELECT ${COLUMNS} FROM buddy_messages WHERE user_id = ? AND client_id = ?`).get(userId, clientId) as Row | undefined
  return row ? toMessage(row) : null
}

/** The message right after another one (the reply to a user message). */
export const after = (db: Db, userId: string, seq: number) => {
  const row = db.prepare(`SELECT ${COLUMNS} FROM buddy_messages WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT 1`).get(userId, seq) as Row | undefined
  return row ? toMessage(row) : null
}

/** Changes text, status, activity or parts of a message; every change gets a new rev so all phones see it. */
export function update(db: Db, userId: string, id: string, changes: { text?: string; status?: BuddyStatus; activity?: BuddyActivity | null; parts?: (parts: BuddyPart[]) => BuddyPart[] }) {
  const current = byId(db, userId, id)
  if (!current) return null
  const parts = changes.parts ? changes.parts(current.parts) : current.parts
  db.prepare('UPDATE buddy_messages SET text = ?, status = ?, activity = ?, parts = ?, rev = ? WHERE user_id = ? AND id = ?').run(
    changes.text ?? current.text, changes.status ?? current.status, changes.activity === undefined ? current.activity : changes.activity, JSON.stringify(parts), nextRev(db), userId, id,
  )
  return byId(db, userId, id)
}

export const addPart = (db: Db, userId: string, id: string, part: BuddyPart) => update(db, userId, id, { parts: (parts) => [...parts, part] })

/** Sets the state of an action or confirmation part, wherever it is. */
export function setPartState(db: Db, userId: string, messageId: string, partId: string, changes: Partial<Extract<BuddyPart, { id: string }>>) {
  return update(db, userId, messageId, { parts: (parts) => parts.map((p) => ('id' in p && p.id === partId ? ({ ...p, ...changes } as BuddyPart) : p)) })
}

/** Newest messages before a seq (or the newest at all), returned oldest first. */
export function page(db: Db, userId: string, before: number | undefined, limit: number) {
  const rows = db.prepare(`SELECT ${COLUMNS} FROM buddy_messages WHERE user_id = ? AND seq < ? ORDER BY seq DESC LIMIT ?`).all(userId, before ?? Number.MAX_SAFE_INTEGER, limit + 1) as Row[]
  return { messages: rows.slice(0, limit).reverse().map(toMessage), more: rows.length > limit }
}

/** Every message that changed after the cursor. */
export function changes(db: Db, userId: string, since: number) {
  const rows = db.prepare(`SELECT ${COLUMNS}, rev FROM buddy_messages WHERE user_id = ? AND rev > ? ORDER BY seq`).all(userId, since) as (Row & { rev: number })[]
  return { messages: rows.map(toMessage), rev: Math.max(since, ...rows.map((r) => r.rev)) }
}

export const latestRev = (db: Db, userId: string) => (db.prepare('SELECT coalesce(max(rev), 0) AS rev FROM buddy_messages WHERE user_id = ?').get(userId) as { rev: number }).rev

/** Messages in order from a seq on (context and summary). */
export const since = (db: Db, userId: string, seq: number) =>
  (db.prepare(`SELECT ${COLUMNS} FROM buddy_messages WHERE user_id = ? AND seq > ? ORDER BY seq`).all(userId, seq) as Row[]).map(toMessage)

/** The whole conversation, searched by words (search_history): newest first. untrusted: built on outside content. */
export function search(db: Db, userId: string, query: string, limit = 8) {
  const words = simplify(query).split(' ').filter((w) => w.length > 1)
  if (!words.length) return []
  const rows = db.prepare(`SELECT ${COLUMNS}, untrusted FROM buddy_messages WHERE user_id = ? AND text != '' ORDER BY seq DESC`).iterate(userId) as Iterable<Row & { untrusted: number }>
  const found: (BuddyMessage & { untrusted: boolean })[] = []
  for (const row of rows) {
    if (words.every((w) => simplify(row.text).includes(w))) found.push({ ...toMessage(row), untrusted: !!row.untrusted })
    if (found.length >= limit) break
  }
  return found
}

/** Remembers that an answer read outside content, and the addresses it got to know there (search sources, pages). */
export function markOutside(db: Db, userId: string, id: string, untrusted: boolean, urls: string[]) {
  db.prepare('UPDATE buddy_messages SET untrusted = max(untrusted, ?), urls = ? WHERE user_id = ? AND id = ?').run(untrusted ? 1 : 0, JSON.stringify(urls.slice(0, 200)), userId, id)
}

/** Addresses in a text the person wrote, without trailing punctuation. */
export const urlsIn = (text: string) => [...text.matchAll(/https:\/\/[^\s<>"'()[\]{}]+/g)].map((m) => m[0].replace(/[.,;:!?]+$/, ''))

/**
 * Whether an address may be opened: the person wrote it in a message, or an earlier answer got it from a search
 * source or a page it read. Compared exactly, so the model cannot add data to a known address.
 */
export function knownUrl(db: Db, userId: string, url: string) {
  const written = db.prepare("SELECT text FROM buddy_messages WHERE user_id = ? AND role = 'user' AND instr(text, ?) > 0").all(userId, url) as { text: string }[]
  if (written.some((m) => urlsIn(m.text).includes(url))) return true
  const seen = db.prepare('SELECT urls FROM buddy_messages WHERE user_id = ? AND instr(urls, ?) > 0').all(userId, JSON.stringify(url).slice(1, -1)) as { urls: string }[]
  return seen.some((m) => (JSON.parse(m.urls) as string[]).includes(url))
}

/** Deletes the whole conversation; a new epoch tells every phone to drop its copy. */
export function clear(db: Db, userId: string) {
  state(db, userId)
  db.prepare('DELETE FROM buddy_messages WHERE user_id = ?').run(userId)
  db.prepare('DELETE FROM buddy_actions WHERE user_id = ?').run(userId)
  db.prepare("UPDATE buddy_state SET epoch = ?, summary = '', summary_seq = 0 WHERE user_id = ?").run(randomUUID(), userId)
}

/** After a restart nothing runs anymore: unfinished answers become failed, the person can retry them. */
export function failUnfinished(db: Db) {
  const rows = db.prepare("SELECT user_id, id FROM buddy_messages WHERE status IN ('running', 'queued')").all() as { user_id: string; id: string }[]
  for (const row of rows) update(db, row.user_id, row.id, { status: 'failed', activity: null })
}
