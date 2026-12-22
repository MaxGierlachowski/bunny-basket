import { createHmac } from 'node:crypto'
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
export type SupportConfig = { url: string; inbox: string; hmacToken: string; fetch?: typeof fetch }

type ChatwootMessage = { id: number; content: string | null; message_type: number; created_at: number; private?: boolean }
type ChatwootConversation = { id: number; status: string }

const INCOMING = 0
const OUTGOING = 1

const messageSchema = z.object({ text: z.string().trim().min(1).max(4000), email: z.email().max(200).optional() })

/** Null when Chatwoot is not configured: the routes then answer 503 and the app hides the chat. */
export function supportConfigFromEnv(env = process.env): SupportConfig | undefined {
  const { CHATWOOT_URL: url, CHATWOOT_INBOX_IDENTIFIER: inbox, CHATWOOT_HMAC_TOKEN: hmacToken } = env
  return url && inbox && hmacToken ? { url: url.replace(/\/+$/, ''), inbox, hmacToken } : undefined
}

export function supportRoutes(db: Db, config?: SupportConfig) {
  const app = new Hono<Env>()
  if (!config) return app.all('*', (c) => c.json({ error: 'Support is not set up on this server', code: 'NO_SUPPORT' }, 503))
  const { url, inbox, hmacToken, fetch: fetchFn = fetch } = config

  async function chatwoot<T>(path: string, body?: unknown): Promise<T> {
    const res = await fetchFn(`${url}/public/api/v1/inboxes/${inbox}/contacts${path}`, {
      method: body ? 'POST' : 'GET',
      headers: { 'content-type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null)
    if (!res?.ok) {
      console.error(`Chatwoot request failed: ${res?.status ?? 'unreachable'}`)
      throw new HTTPException(502, { message: 'Support is not reachable' })
    }
    return (await res.json()) as T
  }

  const savedContact = (userId: string) =>
    (db.prepare('SELECT source_id FROM support_contacts WHERE user_id = ?').get(userId) as { source_id: string } | undefined)?.source_id

  /**
   * The e-mail comes from the app unverified, so it only goes into a custom attribute: Chatwoot merges contacts by their
   * real e-mail field, which would open other people's conversations.
   */
  async function createContact(userId: string, email?: string) {
    ensureUser(db, userId)
    const { name } = db.prepare('SELECT name FROM users WHERE id = ?').get(userId) as { name: string }
    const { source_id } = await chatwoot<{ source_id: string }>('', {
      identifier: userId,
      identifier_hash: createHmac('sha256', hmacToken).update(userId).digest('hex'),
      name: name || 'Bunny Basket Nutzer',
      custom_attributes: { account_email: email },
    })
    db.prepare('INSERT OR REPLACE INTO support_contacts (user_id, source_id) VALUES (?, ?)').run(userId, source_id)
    return source_id
  }

  const conversationsOf = (contact: string) => chatwoot<ChatwootConversation[]>(`/${contact}/conversations`)

  async function messagesOf(contact: string): Promise<SupportMessage[]> {
    const conversations = await conversationsOf(contact)
    const lists = await Promise.all(conversations.map((c) => chatwoot<ChatwootMessage[]>(`/${contact}/conversations/${c.id}/messages`)))
    return lists
      .flat()
      .filter((m) => !m.private && m.content && (m.message_type === INCOMING || m.message_type === OUTGOING))
      .map((m) => ({ id: m.id, text: m.content ?? '', fromTeam: m.message_type === OUTGOING, at: m.created_at * 1000 }))
      .sort((a, b) => a.id - b.id)
  }

  app.get('/messages', async (c) => {
    const contact = savedContact(c.get('userId'))
    return c.json({ messages: contact ? await messagesOf(contact) : [] })
  })

  /** Goes into the open conversation, or starts a new one after the last was resolved. */
  app.post('/messages', zValidator('json', messageSchema), async (c) => {
    const { text, email } = c.req.valid('json')
    const contact = savedContact(c.get('userId')) ?? (await createContact(c.get('userId'), email))
    const open = (await conversationsOf(contact)).find((conversation) => conversation.status !== 'resolved')
    const { id } = open ?? (await chatwoot<ChatwootConversation>(`/${contact}/conversations`, {}))
    await chatwoot(`/${contact}/conversations/${id}/messages`, { content: text })
    return c.json({ messages: await messagesOf(contact) })
  })

  return app
}
