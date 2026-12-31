import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SUMMARIZE_AT } from '../src/buddy/context.ts'
import { post, testApp, token } from './helpers.ts'
import { ask, buddyApp, call, connect, messages, say, script, send, settled, tools } from './buddyHelpers.ts'

const del = (app: any, path: string, bearer: string) => app.request(path, { method: 'DELETE', headers: { authorization: `Bearer ${bearer}` } })
const chatCalls = (fake: { requests: { url: string }[] }) => fake.requests.filter((r) => r.url.endsWith('/chat/completions')).length

test('a message and its answer are stored and come back on every device', async () => {
  const { app, anna, fake } = await buddyApp()
  fake.chat = () => say('Linsencurry passt heute gut.')
  const res = await send(app, anna, 'Was koche ich heute?')
  assert.equal(res.status, 202)
  const [question, reply] = await settled(app, anna)
  assert.deepEqual([question.role, question.text, reply.role, reply.text, reply.status], ['user', 'Was koche ich heute?', 'assistant', 'Linsencurry passt heute gut.', 'done'])
  // Another phone of the same person reads the same conversation
  const page = await messages(app, await token('anna'))
  assert.deepEqual(page.messages.map((m) => m.id), [question.id, reply.id])
})

test('history is personal: household members and others see nothing of it', async () => {
  const { app, anna } = await buddyApp()
  await ask(app, anna, 'Ich mag keinen Koriander')
  const ben = await token('ben')
  const { code } = (await (await post(app, '/api/household/invite', {}, anna)).json()) as any
  await post(app, '/api/household/join', { code }, ben)
  assert.deepEqual((await messages(app, ben)).messages, [])
  assert.deepEqual((await messages(app, ben, '?since=0')).messages, [])
  assert.equal((await messages(app, anna)).messages.length, 2)
})

test('sending twice with the same clientId stores one message and runs one answer', async () => {
  const { app, anna, fake } = await buddyApp()
  const first = await send(app, anna, 'Hallo', 'client-0001')
  const again = await send(app, anna, 'Hallo', 'client-0001')
  assert.equal(first.status, 202)
  assert.equal(again.status, 200)
  assert.equal(((await first.json()) as any).message.id, ((await again.json()) as any).message.id)
  await settled(app, anna)
  assert.equal((await messages(app, anna)).messages.length, 2)
  assert.equal(chatCalls(fake), 1)
})

test('two phones sending at once keep the order; pages and changes give every message once', async () => {
  const { app, anna, fake } = await buddyApp()
  let release!: () => void
  const gate = new Promise<void>((r) => (release = r))
  let n = 0
  fake.chat = async () => {
    if (n++ === 0) await gate
    return say(`Antwort ${n}`)
  }
  const phone2 = await token('anna')
  await send(app, anna, 'Frage 1 vom Handy')
  await send(app, phone2, 'Frage 2 vom Tablet')
  await send(app, anna, 'Frage 3 vom Handy')
  const waiting = (await messages(app, anna)).messages
  assert.deepEqual(waiting.map((m) => m.status), ['done', 'running', 'done', 'queued', 'done', 'queued'])
  release()
  const all = await settled(app, anna)
  assert.deepEqual(all.map((m) => m.text), ['Frage 1 vom Handy', 'Antwort 1', 'Frage 2 vom Tablet', 'Antwort 2', 'Frage 3 vom Handy', 'Antwort 3'])
  assert.deepEqual(all.map((m) => m.seq), [1, 2, 3, 4, 5, 6])

  const newest = await messages(app, anna, '?limit=4')
  assert.equal(newest.more, true)
  const older = await messages(app, phone2, `?before=${newest.messages[0].seq}&limit=4`)
  assert.equal(older.more, false)
  assert.deepEqual([...older.messages, ...newest.messages].map((m) => m.seq), [1, 2, 3, 4, 5, 6])
  const changed = await messages(app, phone2, `?since=${newest.rev}`)
  assert.deepEqual(changed.messages, [])
})

test('an answer goes on after the request; after a restart an unfinished one is failed and can be retried', async () => {
  const { app, db, anna, fake } = await buddyApp()
  fake.chat = () => new Promise(() => undefined) // the model never answers before the "restart"
  await send(app, anna, 'Plan mir die Woche')
  assert.equal((await messages(app, anna)).messages[1].status, 'running')

  const restarted = testApp({}, db).app
  const [, reply] = (await messages(restarted, anna)).messages
  assert.equal(reply.status, 'failed')

  const { app: again, fake: fake2 } = await buddyApp({ db })
  fake2.chat = () => say('Montag: Linsencurry')
  assert.equal((await post(again, `/api/buddy/messages/${reply.id}/retry`, { today: '2026-12-31' }, anna)).status, 202)
  const [, retried] = await settled(again, anna)
  assert.deepEqual([retried.id, retried.status, retried.text], [reply.id, 'done', 'Montag: Linsencurry'])
})

test('stop ends the running answer and drops the waiting ones', async () => {
  const { app, anna, fake } = await buddyApp()
  fake.chat = (body) => new Promise(() => void body)
  await send(app, anna, 'Erste')
  await send(app, anna, 'Zweite')
  await post(app, '/api/buddy/stop', {}, anna)
  const all = await settled(app, anna)
  assert.deepEqual(all.map((m) => m.status), ['done', 'stopped', 'done', 'stopped'])
})

test('a long conversation is summarized with the own model; a failing summary loses nothing', async () => {
  const { app, db, anna, fake } = await buddyApp()
  const long = 'Ich esse gern Kichererbsen und mag keinen Koriander. '.repeat(40)
  let summaryWorks = false
  let summaries = 0
  fake.chat = (body) => {
    if (String(body.messages[0].content).includes('long-term memory')) {
      summaries++
      return summaryWorks ? say('- mag Kichererbsen, keinen Koriander') : new Response('{"error":{"message":"overloaded"}}', { status: 529 })
    }
    return say(long)
  }
  const rounds = Math.ceil(SUMMARIZE_AT / (long.length * 2)) + 8
  for (let i = 0; i < rounds; i++) await ask(app, anna, `${long} Nummer ${i}`)
  await new Promise((r) => setTimeout(r, 30))
  assert.ok(summaries > 0, 'a summary was tried')
  assert.equal((db.prepare('SELECT summary_seq FROM buddy_state').get() as any).summary_seq, 0)
  assert.equal((await messages(app, anna, '?limit=100')).messages.length, rounds * 2)

  summaryWorks = true
  await ask(app, anna, 'Und jetzt?')
  await new Promise((r) => setTimeout(r, 30))
  const stored = db.prepare('SELECT summary, summary_seq FROM buddy_state').get() as any
  assert.equal(stored.summary, '- mag Kichererbsen, keinen Koriander')
  assert.ok(stored.summary_seq > 0)
  // The next request carries the summary and leaves the folded messages out, all of them stay visible
  await ask(app, anna, 'Was weißt du über mich?')
  const last = fake.requests.filter((r) => r.url.endsWith('/chat/completions')).at(-1)!.body
  assert.match(last.messages[0].content, /mag Kichererbsen, keinen Koriander/)
  assert.ok(!last.messages.some((m: any) => m.content?.includes?.('Nummer 0')))
  assert.ok(JSON.stringify(last.messages).length < 40_000)
  assert.equal((await messages(app, anna, '?limit=100')).messages.length, rounds * 2 + 4)
})

test('Buddy can search the whole history for older plans', async () => {
  const { app, anna, fake } = await buddyApp()
  await ask(app, anna, 'Merk dir: am Samstag gibt es Kaiserschmarrn')
  fake.chat = (body) => {
    const result = body.messages.find((m: any) => m.role === 'tool')
    return result ? say(`Gefunden: ${result.content}`) : tools(call('search_history', { query: 'kaiserschmarrn samstag' }))
  }
  const reply = await ask(app, anna, 'Was wollten wir am Samstag essen?')
  assert.match(reply.text, /Kaiserschmarrn/)
  const other = await token('ben')
  await connect(app, other)
  const theirs = await ask(app, other, 'Was wollten wir am Samstag essen?')
  assert.match(theirs.text, /Gefunden: \[\]/)
})

test('deleting the history and the account removes the conversation', async () => {
  const { app, db, anna } = await buddyApp()
  await ask(app, anna, 'Hallo')
  const before = (await messages(app, anna)).epoch
  await del(app, '/api/buddy/history', anna)
  const after = await messages(app, anna)
  assert.deepEqual(after.messages, [])
  assert.notEqual(after.epoch, before)
  await ask(app, anna, 'Nochmal')
  await del(app, '/api/me', anna)
  for (const table of ['buddy_messages', 'buddy_state', 'buddy_actions']) assert.equal((db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as any).n, 0, table)
})

test('without a stored key nothing is stored and the app is told why', async () => {
  const { app } = testApp({ keySecret: Buffer.alloc(32, 1) })
  const anna = await token('anna')
  const res = await send(app, anna, 'Hallo')
  assert.equal(res.status, 409)
  assert.equal(((await res.json()) as any).code, 'AI_KEY_MISSING')
  assert.deepEqual((await messages(app, anna)).messages, [])
})

test('the old endpoint of builds up to 8 answers as before and stores no history', async () => {
  const { app, anna, fake } = await buddyApp()
  fake.chat = script(tools(call('propose_list_items', { items: [{ name: 'Milch' }] })), say('Soll ich Milch auf die Liste setzen?'))
  const res = await post(app, '/api/ai/buddy', { ai: { key: 'sk-old-build-123456' }, today: '2026-12-31', messages: [{ role: 'user', content: 'Milch?' }] }, anna)
  assert.deepEqual(await res.json(), { reply: 'Soll ich Milch auf die Liste setzen?', widgets: [{ type: 'list', items: [{ name: 'Milch' }] }] })
  assert.deepEqual((await messages(app, anna)).messages, [])
})
