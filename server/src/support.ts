import { ChatwootError, createSupport, type SupportConfig } from '@mxgi/app-kit/server'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { z } from 'zod'
import type { SupportMessage } from '../../shared/types.ts'
import type { Env } from './app.ts'
import type { Db } from './db.ts'
import { ensureUser } from './households.ts'

/**
 * Support chat through a self-hosted Chatwoot (API inbox with identity validation), shared with our other apps.
 * The app never talks to Chatwoot: this server proxies its client API and signs the contact identifier (the user id) with the inbox HMAC token.
 */
const messageSchema = z.object({ text: z.string().trim().min(1).max(4000), email: z.email().max(200).optional() })

export function supportRoutes(db: Db, config: SupportConfig = {}) {
  const app = new Hono<Env>()
  const support = createSupport(config)
  if (!support) return app.all('*', (c) => c.json({ error: 'Support is not set up on this server', code: 'NO_SUPPORT' }, 503))

  app.onError((error) => {
    if (!(error instanceof ChatwootError)) throw error
    console.error(error.message)
    throw new HTTPException(502, { message: 'Support is not reachable' })
  })

  const savedContact = (userId: string) =>
    (db.prepare('SELECT source_id FROM support_contacts WHERE user_id = ?').get(userId) as { source_id: string } | undefined)?.source_id

  /**
   * The e-mail comes from the app unverified, so it only goes into a custom attribute: Chatwoot merges contacts by their
   * real e-mail field, which would open other people's conversations.
   */
  async function createContact(userId: string, email?: string) {
    ensureUser(db, userId)
    const { name } = db.prepare('SELECT name FROM users WHERE id = ?').get(userId) as { name: string }
    const contact = await support!.createContact({ identifier: userId, name: name || 'Bunny Basket Nutzer', attributes: { account_email: email } })
    db.prepare('INSERT OR REPLACE INTO support_contacts (user_id, source_id) VALUES (?, ?)').run(userId, contact)
    return contact
  }

  const messagesOf = async (contact: string): Promise<SupportMessage[]> =>
    (await support.messages(contact)).map(({ id, text, fromTeam, at }) => ({ id, text, fromTeam, at }))

  app.get('/messages', async (c) => {
    const contact = savedContact(c.get('userId'))
    return c.json({ messages: contact ? await messagesOf(contact) : [] })
  })

  /** Goes into the open conversation, or starts a new one after the last was resolved. */
  app.post('/messages', zValidator('json', messageSchema), async (c) => {
    const { text, email } = c.req.valid('json')
    const contact = savedContact(c.get('userId')) ?? (await createContact(c.get('userId'), email))
    await support.send(contact, text)
    return c.json({ messages: await messagesOf(contact) })
  })

  return app
}
