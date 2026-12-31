import { randomUUID } from 'node:crypto'
import type { BuddyDetail, BuddyPart } from '../../../shared/buddy.ts'
import type { Db } from '../db.ts'
import { ensureUser } from '../households.ts'
import { assertLive } from '../live.ts'
import { put, remove, row, stampOf, type Written } from '../records.ts'
import { ToolError, type ToolContext } from '../tools/index.ts'
import { describe, stamps } from './describe.ts'
import { setPartState } from './history.ts'
import { findTool } from './tools.ts'

/**
 * Confirmations and undo. A confirmation keeps the exact input the model gave; only the person's app can carry it out
 * (the model has no tool for it), once, before it expires, and only for the person it belongs to. Undo puts back
 * exactly the records an action wrote, and refuses when one of them was changed since.
 */

export const CONFIRM_MINUTES = 30

export class ActionError extends Error {
  status: 404 | 409 | 410
  constructor(status: ActionError['status'], message: string) {
    super(message)
    this.status = status
  }
}

type Row = { id: string; message_id: string; kind: 'confirm' | 'undo'; tool: string; input: string; options: string | null; changes: string | null; expires_at: string | null; used_at: string | null }

/** What a confirmation shows, built on the server from the stored input and the current records. stamps: the records' versions at proposal time. */
export type Shown = { label: string; details: BuddyDetail[]; preview?: string; stamps: ReturnType<typeof stamps> }

const insert = (db: Db, userId: string, messageId: string, kind: Row['kind'], tool: string, fields: { input?: unknown; options?: string[]; changes?: unknown; expiresAt?: string }) => {
  assertLive()
  const id = randomUUID()
  db.prepare('INSERT INTO buddy_actions (id, user_id, message_id, kind, tool, input, options, changes, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    id, userId, messageId, kind, tool, JSON.stringify(fields.input ?? {}), fields.options ? JSON.stringify(fields.options) : null, fields.changes ? JSON.stringify(fields.changes) : null, fields.expiresAt ?? null, new Date().toISOString(),
  )
  return id
}

/** Keeps a change for the person to confirm. options: pictures to choose from (offer_recipe_images). */
export function propose(db: Db, userId: string, messageId: string, tool: string, input: unknown, shown: Shown, options?: string[]): BuddyPart {
  const expiresAt = new Date(Date.now() + CONFIRM_MINUTES * 60_000).toISOString()
  const id = insert(db, userId, messageId, 'confirm', tool, { input, options, changes: shown.stamps, expiresAt })
  return {
    type: 'confirm', id, label: shown.label, expiresAt, state: 'pending',
    ...(shown.details.length && { details: shown.details }), ...(shown.preview && { preview: shown.preview }), ...(options && { images: options }),
  }
}

/** Remembers what an immediate action wrote, for undo. */
export function undoable(db: Db, userId: string, messageId: string, tool: string, written: Written[], label: string): BuddyPart {
  const id = insert(db, userId, messageId, 'undo', tool, { changes: written })
  return { type: 'action', id, label, state: 'done' }
}

/** Only the person's own actions; someone else's id is simply not found. */
const own = (db: Db, userId: string, id: string, kind: Row['kind']) => {
  const row = db.prepare('SELECT * FROM buddy_actions WHERE id = ? AND user_id = ? AND kind = ?').get(id, userId, kind) as Row | undefined
  if (!row) throw new ActionError(404, 'Not found')
  return row
}

/** Marks the action used; false when it already was (a second tap, another phone). */
const claim = (db: Db, id: string) => db.prepare('UPDATE buddy_actions SET used_at = ? WHERE id = ? AND used_at IS NULL').run(new Date().toISOString(), id).changes === 1

export async function confirm(ctx: ToolContext, id: string, decision: { approve: boolean; choice?: number }) {
  const { db, userId } = ctx
  const row = own(db, userId, id, 'confirm')
  if (row.used_at) throw new ActionError(409, 'Schon erledigt.')
  if (Date.parse(row.expires_at!) < Date.now()) {
    if (claim(db, id)) setPartState(db, userId, row.message_id, id, { state: 'expired' })
    throw new ActionError(410, 'Diese Bestätigung ist abgelaufen. Frag Buddy einfach nochmal.')
  }
  if (!claim(db, id)) throw new ActionError(409, 'Schon erledigt.')
  if (!decision.approve) return setPartState(db, userId, row.message_id, id, { state: 'declined' })

  const stored = JSON.parse(row.input)
  // What was shown must still be true: refuse when one of the records changed since the proposal.
  const now = JSON.stringify(stamps(ctx, describe(ctx, row.tool, stored, 'de').watch))
  if (now !== (row.changes ?? '[]')) {
    const message = 'Das wurde inzwischen geändert. Frag Buddy bitte nochmal.'
    setPartState(db, userId, row.message_id, id, { state: 'failed', result: message })
    throw new ActionError(409, message)
  }

  const options: string[] | null = row.options ? JSON.parse(row.options) : null
  let tool = findTool(row.tool)!
  let input = stored
  if (options) {
    const url = options[decision.choice ?? -1]
    if (!url) {
      db.prepare('UPDATE buddy_actions SET used_at = NULL WHERE id = ?').run(id)
      throw new ActionError(409, 'Bitte wähle eines der Bilder.')
    }
    tool = findTool('set_recipe_image')!
    input = { id: stored.recipeId, url }
  }
  try {
    await tool.run(tool.input.parse(input) as never, ctx)
    return setPartState(db, userId, row.message_id, id, { state: 'done' })
  } catch (error) {
    if (!(error instanceof ToolError)) console.error(`buddy confirm ${row.tool}`, error)
    return setPartState(db, userId, row.message_id, id, { state: 'failed', result: error instanceof ToolError ? error.message : 'Das ging gerade nicht.' })
  }
}

export function undo(db: Db, userId: string, id: string) {
  const action = own(db, userId, id, 'undo')
  if (action.used_at) throw new ActionError(409, 'Schon rückgängig gemacht.')
  const changes: Written[] = JSON.parse(action.changes ?? '[]')
  const changed = changes.filter((c) => stampOf(db, userId, c.kind, c.id) !== c.after)
  if (changed.length) {
    const names = changed.map((c) => ((c.before ?? row(db, userId, c.kind, c.id)) as { name?: string } | undefined)?.name).filter(Boolean)
    throw new ActionError(409, `Das geht nicht mehr: inzwischen wurde etwas davon geändert${names.length ? ` (${names.join(', ')})` : ''}.`)
  }
  if (!claim(db, id)) throw new ActionError(409, 'Schon rückgängig gemacht.')
  const mine = new Set(changes.map((c) => `${c.kind}:${c.id}`))
  for (const c of changes) {
    if (c.before) put(db, userId, c.kind, [c.before as { id: string }])
    else if (c.kind !== 'food' || !stillUsed(db, userId, c.id, mine)) remove(db, userId, c.kind, [c.id])
  }
  return setPartState(db, userId, action.message_id, id, { state: 'undone' })
}

/** Whether something outside this action (a later recipe, a meal, a diary entry of anyone in the household) uses a food. */
function stillUsed(db: Db, userId: string, foodId: string, mine: Set<string>) {
  const householdId = ensureUser(db, userId)
  const members = db.prepare('SELECT user_id FROM household_members WHERE household_id = ?').all(householdId) as { user_id: string }[]
  const scopes = [householdId, ...members.map((m) => `u:${m.user_id}`)]
  const users = db.prepare(`SELECT kind, id FROM records WHERE scope IN (${scopes.map(() => '?').join(', ')}) AND kind != 'food' AND deleted = 0 AND instr(data, ?) > 0`)
    .all(...scopes, JSON.stringify(foodId)) as { kind: string; id: string }[]
  return users.some((u) => !mine.has(`${u.kind}:${u.id}`))
}
