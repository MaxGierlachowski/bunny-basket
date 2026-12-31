import { zValidator } from '@hono/zod-validator'
import { Hono, type MiddlewareHandler } from 'hono'
import { z } from 'zod'
import { searchesWeb, type AiSettings, type BuddyPage } from '../../../shared/buddy.ts'
import type { Env } from '../app.ts'
import type { Db } from '../db.ts'
import type { Net } from '../net.ts'
import { viennaToday } from '../tools/common.ts'
import { confirm, undo } from './actions.ts'
import { after, byClientId, byId, changes, clear, failUnfinished, latestRev, page, sendTurn, state, update } from './history.ts'
import type { Runner } from './run.ts'

/** /api/buddy: the chat. Every route works on the signed-in person's own conversation only. */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const lang = z.enum(['de', 'en']).default('de')

const json = <T extends z.ZodType>(schema: T) =>
  zValidator('json', schema, (result, c) => {
    if (!result.success) return c.json({ error: 'Invalid request', issues: result.error.issues.slice(0, 5) }, 400)
  })

const schemas = {
  send: z.strictObject({ clientId: z.string().min(8).max(64), text: z.string().trim().min(1).max(4000), today: day, lang }),
  retry: z.strictObject({ today: day, lang }),
  // Only the decision: the change itself is the one stored with the confirmation, the app cannot send another
  confirm: z.strictObject({ approve: z.boolean(), choice: z.number().int().min(0).max(5).optional() }),
}

export type BuddyOptions = { db: Db; net?: Net; publicUrl: string; aiFor: (userId: string) => AiSettings; limitAi: MiddlewareHandler<Env>; runner: Runner }

export function buddyRoutes({ db, net, publicUrl, aiFor, limitAi, runner }: BuddyOptions) {
  // Nothing runs after a restart: unfinished answers show as failed with a retry
  failUnfinished(db)
  const { start, stop, isRunning } = runner
  const routes = new Hono<Env>()

  const pageOf = (userId: string, body: Pick<BuddyPage, 'messages' | 'more'> & { rev?: number }): BuddyPage => {
    let ai: AiSettings | undefined
    try {
      ai = aiFor(userId)
    } catch {
      // no key: the app shows how to connect one
    }
    const web = !!ai && searchesWeb(ai)
    return { epoch: state(db, userId).epoch, rev: body.rev ?? latestRev(db, userId), messages: body.messages, more: body.more, webSearch: web, provider: ai?.provider }
  }

  /** ?before=seq pages back (newest first page without it), ?since=rev returns what changed after the cursor. */
  routes.get('/messages', (c) => {
    const userId = c.get('userId')
    const since = c.req.query('since')
    if (since !== undefined) return c.json(pageOf(userId, { ...changes(db, userId, Math.max(0, Number(since) || 0)), more: false }))
    const before = Number(c.req.query('before')) || undefined
    const limit = Math.min(Math.max(Number(c.req.query('limit')) || 30, 1), 100)
    return c.json(pageOf(userId, { ...page(db, userId, before, limit), rev: latestRev(db, userId) }))
  })

  routes.post('/messages', limitAi, json(schemas.send), (c) => {
    const userId = c.get('userId')
    const { clientId, text, today, lang } = c.req.valid('json')
    // Sent twice (no answer arrived, a second tap): the first one stands, nothing runs again
    const known = byClientId(db, userId, clientId)
    if (known) return c.json({ message: known, reply: after(db, userId, known.seq) })
    aiFor(userId) // no usable key: refused before anything is stored
    const { message, reply } = sendTurn(db, userId, text, clientId)
    start(userId, { replyId: reply.id, today, lang })
    return c.json({ message, reply: byId(db, userId, reply.id) }, 202)
  })

  routes.post('/messages/:id/retry', limitAi, json(schemas.retry), (c) => {
    const userId = c.get('userId')
    const reply = byId(db, userId, c.req.param('id'))
    if (!reply || reply.role !== 'assistant') return c.json({ error: 'Not found' }, 404)
    if (reply.status !== 'failed' && reply.status !== 'stopped') return c.json({ error: 'Diese Antwort läuft oder ist fertig.' }, 409)
    aiFor(userId)
    const { today, lang } = c.req.valid('json')
    update(db, userId, reply.id, { status: 'queued', activity: null, text: '' })
    start(userId, { replyId: reply.id, today, lang })
    return c.json({ reply: byId(db, userId, reply.id) }, 202)
  })

  routes.post('/stop', (c) => {
    stop(c.get('userId'))
    return c.json({ ok: true, running: isRunning(c.get('userId')) })
  })

  routes.post('/actions/:id/confirm', json(schemas.confirm), async (c) => {
    const userId = c.get('userId')
    const ctx = { db, userId, publicUrl, today: viennaToday, net }
    return c.json({ message: await confirm(ctx, c.req.param('id'), c.req.valid('json')) })
  })

  routes.post('/actions/:id/undo', (c) => c.json({ message: undo(db, c.get('userId'), c.req.param('id')) }))

  routes.delete('/history', (c) => {
    stop(c.get('userId'))
    clear(db, c.get('userId'))
    return c.json({ ok: true, epoch: state(db, c.get('userId')).epoch })
  })

  return routes
}
