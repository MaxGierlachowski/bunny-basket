import assert from 'node:assert/strict'
import { createHmac, randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { get, post, testApp, token } from './helpers.ts'

const HMAC = 'inbox-hmac-token'

/** A tiny in-memory Chatwoot client API: contacts, conversations and messages. */
function fakeChatwoot() {
  const contacts = new Map<string, any>()
  const conversations: { id: number; source: string; status: string; messages: object[] }[] = []
  let nextId = 1
  const fetchFn = (async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname.replace('/public/api/v1/inboxes/inbox-1/contacts', '')
    const body = init.body ? JSON.parse(String(init.body)) : null
    const [, source, , conversationId, messages] = path.split('/')
    if (!source) {
      if (body.identifier_hash !== createHmac('sha256', HMAC).update(body.identifier).digest('hex')) return new Response('{}', { status: 401 })
      const source_id = randomUUID()
      contacts.set(source_id, body)
      return Response.json({ source_id })
    }
    if (messages) {
      const conversation = conversations.find((c) => c.id === Number(conversationId))!
      if (body) conversation.messages.push({ id: nextId++, content: body.content, message_type: 0, created_at: 100 })
      return Response.json(conversation.messages)
    }
    if (!body) return Response.json(conversations.filter((c) => c.source === source))
    const conversation = { id: conversations.length + 1, source, status: 'open', messages: [] }
    conversations.push(conversation)
    return Response.json(conversation)
  }) as typeof fetch
  const reply = (content: string, extra: object = {}) => conversations[0].messages.push({ id: nextId++, content, message_type: 1, created_at: 200, ...extra })
  return { contacts, conversations, reply, config: { url: 'https://chat.test', inbox: 'inbox-1', hmacToken: HMAC, fetch: fetchFn } }
}

test('support answers 503 without Chatwoot and 401 without an account', async () => {
  assert.equal((await get(testApp().app, '/api/support/messages', await token('anna'))).status, 503)
  assert.equal((await get(testApp({ support: fakeChatwoot().config }).app, '/api/support/messages')).status, 401)
})

test('reading creates no contact, writing does once', async () => {
  const chatwoot = fakeChatwoot()
  const { app } = testApp({ support: chatwoot.config })
  const anna = await token('anna')
  await post(app, '/api/me', { name: 'Anna' }, anna)
  assert.deepEqual(await (await get(app, '/api/support/messages', anna)).json(), { messages: [] })
  assert.equal(chatwoot.contacts.size, 0)

  await post(app, '/api/support/messages', { text: 'Hallo', email: 'anna@example.com' }, anna)
  await post(app, '/api/support/messages', { text: 'Noch was' }, anna)
  assert.equal(chatwoot.conversations.length, 1)
  const [contact] = [...chatwoot.contacts.values()]
  assert.equal(chatwoot.contacts.size, 1)
  assert.equal(contact.name, 'Anna')
  // Never as the real e-mail field: Chatwoot would merge contacts by it.
  assert.equal(contact.email, undefined)
  assert.equal(contact.custom_attributes.account_email, 'anna@example.com')
})

test('team replies arrive, private notes and other people do not', async () => {
  const chatwoot = fakeChatwoot()
  const { app } = testApp({ support: chatwoot.config })
  const [anna, ben] = [await token('anna'), await token('ben')]
  await post(app, '/api/support/messages', { text: 'Hallo' }, anna)
  chatwoot.reply('Intern', { private: true })
  chatwoot.reply('Hallo Anna')
  const read = async (who: string) => ((await (await get(app, '/api/support/messages', who)).json()) as any).messages
  assert.deepEqual((await read(anna)).map((m: any) => [m.text, m.fromTeam]), [['Hallo', false], ['Hallo Anna', true]])
  assert.deepEqual(await read(ben), [])
})

test('a resolved conversation starts a new one', async () => {
  const chatwoot = fakeChatwoot()
  const { app } = testApp({ support: chatwoot.config })
  const anna = await token('anna')
  await post(app, '/api/support/messages', { text: 'Erste' }, anna)
  chatwoot.conversations[0].status = 'resolved'
  await post(app, '/api/support/messages', { text: 'Zweite' }, anna)
  assert.equal(chatwoot.conversations.length, 2)
})

test('empty messages are refused and an unreachable Chatwoot is a 502', async () => {
  const down = (async () => { throw new Error('down') }) as unknown as typeof fetch
  const { app } = testApp({ support: { ...fakeChatwoot().config, fetch: down } })
  const anna = await token('anna')
  assert.equal((await post(app, '/api/support/messages', { text: '  ' }, anna)).status, 400)
  assert.equal((await post(app, '/api/support/messages', { text: 'Hallo' }, anna)).status, 502)
})
