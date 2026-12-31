import { randomBytes, randomUUID } from 'node:crypto'
import type { AiProvider, BuddyMessage, BuddyPage } from '../../shared/buddy.ts'
import type { Net } from '../src/net.ts'
import { get, post, testApp, token, type App } from './helpers.ts'

/**
 * A fake AI provider for Buddy's chat. `chat` answers chat completions (the model), the search handlers answer each
 * provider's native web search, `pages` are web pages. It proves what the server sends and does with the answers,
 * not how a real model behaves.
 */
export type Fake = {
  chat: (body: any) => any | Promise<any>
  pages: Record<string, string | Uint8Array | (() => Promise<string>)>
  search: (url: string, body: any) => any
  requests: { url: string; headers: Headers; body: any }[]
}

export const call = (name: string, args: object, id = `${name}-${randomUUID().slice(0, 6)}`) => ({ id, type: 'function', function: { name, arguments: JSON.stringify(args) } })
export const say = (content: string) => ({ role: 'assistant', content })
export const tools = (...calls: object[]) => ({ role: 'assistant', content: null, tool_calls: calls })

/** Answers in order; the last one repeats. */
export const script = (...answers: any[]) => () => (answers.length > 1 ? answers.shift() : answers[0])

export function fakeNet(fake: Fake): Net {
  return {
    lookup: async () => [{ address: '93.184.216.34' }],
    fetch: (async (url: string | URL, init: RequestInit = {}) => {
      const href = String(url)
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : null
      fake.requests.push({ url: href, headers: new Headers(init.headers), body })
      if (href.endsWith('/chat/completions')) {
        const aborted = new Promise<never>((_, reject) => init.signal?.addEventListener('abort', () => reject(init.signal!.reason)))
        const message = await Promise.race([fake.chat(body), aborted])
        if (message instanceof Response) return message
        return Response.json({ choices: [{ message }] })
      }
      if (/\/responses$|\/v1\/messages$|:generateContent$/.test(href)) return Response.json(fake.search(href, body))
      const entry = fake.pages[href]
      const page = typeof entry === 'function' ? await entry() : entry
      return page === undefined ? new Response('not found', { status: 404 }) : new Response(page as BodyInit, { headers: { 'content-type': typeof page === 'string' ? 'text/html' : 'image/jpeg' } })
    }) as typeof fetch,
  }
}

export async function buddyApp(options: { provider?: AiProvider; db?: Parameters<typeof testApp>[1] } = {}) {
  const fake: Fake = { chat: () => say('Hallo!'), pages: {}, search: () => ({}), requests: [] }
  const keySecret = randomBytes(32)
  const { app, db } = testApp({ keySecret, net: fakeNet(fake) }, options.db)
  const anna = await token('anna')
  await connect(app, anna, options.provider)
  return { app, db, anna, fake, keySecret }
}

export const connect = (app: App, bearer: string, provider: AiProvider = 'openai') =>
  post(app, '/api/ai/connections/buddy', { provider, key: 'sk-test-0123456789abcdef', ...(provider === 'custom' && { baseUrl: 'https://llm.example' }) }, bearer)

export const send = (app: App, bearer: string, text: string, clientId: string = randomUUID(), lang: 'de' | 'en' = 'de') => post(app, '/api/buddy/messages', { clientId, text, today: '2026-12-31', lang }, bearer)

export async function messages(app: App, bearer: string, query = '') {
  return (await (await get(app, `/api/buddy/messages${query}`, bearer)).json()) as BuddyPage
}

/** Waits until no answer of the person runs or waits anymore. */
export async function settled(app: App, bearer: string) {
  for (let i = 0; i < 200; i++) {
    const page = await messages(app, bearer, '?limit=100')
    if (!page.messages.some((m) => m.status === 'running' || m.status === 'queued')) return page.messages
    await new Promise((r) => setTimeout(r, 10))
  }
  throw new Error('Buddy did not finish')
}

/** Sends and returns Buddy's finished reply. */
export async function ask(app: App, bearer: string, text: string, lang: 'de' | 'en' = 'de') {
  await send(app, bearer, text, randomUUID(), lang)
  return (await settled(app, bearer)).at(-1) as BuddyMessage
}

export const part = <T extends BuddyMessage['parts'][number]['type']>(m: BuddyMessage, type: T) => m.parts.find((p) => p.type === type) as Extract<BuddyMessage['parts'][number], { type: T }>

export const recipe = (id: string, name: string, extra: object = {}) => ({ kind: 'recipe', id, updatedAt: new Date().toISOString(), data: { id, name, servings: 2, category: 'alltag', ingredients: [], steps: [], ...extra } })

export const syncRecords = (app: App, bearer: string, changes: object[]) => post(app, '/api/sync', { cursor: 0, changes }, bearer)

/** A gate a fake answer can wait on: open() lets it go on. */
export function gate() {
  let open!: () => void
  const wait = new Promise<void>((r) => (open = r))
  return { wait, open }
}

export const record = (kind: string, data: { id: string } & Record<string, unknown>, updatedAt = new Date().toISOString()) => ({ kind, id: data.id, updatedAt, data })
