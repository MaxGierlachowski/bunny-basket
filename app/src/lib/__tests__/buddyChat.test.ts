import type { BuddyMessage, BuddyPage } from '@shared/buddy.ts'
import { ApiError, api } from '@/lib/api'
import { bindChat, forgetChat, loadOlder, merge, refresh, send, useChat } from '@/lib/buddyChat'

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }))
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), api: jest.fn() }))
jest.mock('@/lib/sync', () => ({ syncNow: jest.fn(async () => true) }))
jest.mock('@/lib/dialog', () => ({ dialog: jest.fn() }))

const mockApi = api as jest.Mock
const msg = (seq: number, extra: Partial<BuddyMessage> = {}): BuddyMessage => ({ id: `m${seq}`, seq, role: seq % 2 ? 'user' : 'assistant', text: `Text ${seq}`, parts: [], status: 'done', activity: null, createdAt: '2026-12-31T10:00:00Z', ...extra })
const page = (messages: BuddyMessage[], extra: Partial<BuddyPage> = {}): BuddyPage => ({ epoch: 'e1', rev: messages.length, messages, more: false, webSearch: true, ...extra })

beforeEach(() => {
  mockApi.mockReset()
  forgetChat()
})

test('changes merge by id in the server order', () => {
  const merged = merge([msg(1), msg(2, { status: 'running' })], [msg(3), msg(2, { text: 'fertig' })])
  expect(merged.map((m) => [m.seq, m.text])).toEqual([[1, 'Text 1'], [2, 'fertig'], [3, 'Text 3']])
})

test('first the newest page, then only what changed; older pages go in front', async () => {
  mockApi.mockResolvedValueOnce(page([msg(3), msg(4)], { more: true, rev: 4 }))
  await refresh()
  expect(mockApi).toHaveBeenLastCalledWith('/api/buddy/messages?limit=30')
  mockApi.mockResolvedValueOnce(page([msg(4, { text: 'neu' }), msg(5)], { rev: 6 }))
  await refresh()
  expect(mockApi).toHaveBeenLastCalledWith('/api/buddy/messages?since=4')
  mockApi.mockResolvedValueOnce(page([msg(1), msg(2)], { more: false }))
  await loadOlder()
  expect(mockApi).toHaveBeenLastCalledWith('/api/buddy/messages?before=3&limit=30')
  expect(useChat.getState().messages.map((m) => m.text)).toEqual(['Text 1', 'Text 2', 'Text 3', 'neu', 'Text 5'])
  expect(useChat.getState().more).toBe(false)
})

test('a history deleted on another phone drops the cache', async () => {
  useChat.setState({ epoch: 'e1', rev: 9, messages: [msg(1), msg(2)] })
  mockApi.mockResolvedValueOnce(page([], { epoch: 'e2', rev: 0 })).mockResolvedValueOnce(page([], { epoch: 'e2', rev: 0 }))
  await refresh()
  expect(useChat.getState()).toMatchObject({ epoch: 'e2', messages: [] })
})

test('offline the cache stays readable; a send that did not arrive keeps its id for the next try', async () => {
  useChat.setState({ epoch: 'e1', rev: 2, messages: [msg(1), msg(2)] })
  mockApi.mockRejectedValue(new ApiError('offline', 0, 'Network request failed'))
  await refresh()
  expect(useChat.getState()).toMatchObject({ offline: true, messages: [msg(1), msg(2)] })
  await expect(send('Hallo')).rejects.toThrow()
  await expect(send('Hallo')).rejects.toThrow()
  const ids = mockApi.mock.calls.filter(([path]) => path === '/api/buddy/messages').map(([, options]) => options.body.clientId)
  expect(ids).toHaveLength(2)
  expect(ids[0]).toBe(ids[1])
  mockApi.mockReset()
  mockApi.mockResolvedValueOnce({ message: msg(3, { text: 'Hallo' }), reply: msg(4, { status: 'queued', text: '' }) })
  await send('Hallo')
  expect(useChat.getState()).toMatchObject({ offline: false, unsent: null })
  expect(useChat.getState().messages.at(-1)?.status).toBe('queued')
})

test('another account on this phone, without signing out, does not see the previous chat; late answers are dropped', async () => {
  bindChat('anna')
  useChat.setState({ epoch: 'e1', rev: 2, messages: [msg(1), msg(2)] })
  bindChat('anna')
  expect(useChat.getState().messages).toHaveLength(2)

  let answer: (page: BuddyPage) => void = () => undefined
  mockApi.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
  const pending = refresh()
  bindChat('ben')
  expect(useChat.getState()).toMatchObject({ owner: 'ben', epoch: null, messages: [] })
  answer(page([msg(3, { text: 'für Anna' })], { rev: 3 }))
  await pending
  expect(useChat.getState()).toMatchObject({ owner: 'ben', epoch: null, messages: [] })
})
