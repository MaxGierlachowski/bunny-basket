import type * as Analytics from '../analytics'
import type * as Settings from '@/store/settings'

jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('node:crypto').randomUUID() }))
jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItem: async () => null, setItem: async () => undefined, removeItem: async () => undefined } }))

const API = 'https://analytics.example/api'
const SECRET = 'test-secret'
const settle = () => new Promise((done) => setTimeout(done, 0))

/** The module as a build with (or without) an analytics server loads it. */
async function load(url?: string, secret = SECRET): Promise<typeof Analytics & typeof Settings> {
  process.env.EXPO_PUBLIC_ANALYTICS_URL = url
  process.env.EXPO_PUBLIC_ANALYTICS_SECRET = secret
  if (!url) delete process.env.EXPO_PUBLIC_ANALYTICS_URL
  let module!: typeof Analytics & typeof Settings
  jest.isolateModules(() => {
    module = { ...jest.requireActual('../analytics'), ...jest.requireActual('@/store/settings') }
  })
  // Loading Expo replaces fetch, so the mock comes after it.
  globalThis.fetch = fetchMock as never
  // Reads the empty storage.
  await settle()
  return module
}

const answer = (status: number) => ({ status }) as Response
const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>()
const sent = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body as string).payload)

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(answer(200))
})

test('sends nothing before the person agrees, then everything in order under a random id', async () => {
  const { track, useAnalytics } = await load(API)
  track('app_installed')
  track('onboarding_step', { step: 'welcome' })
  await settle()
  expect(fetchMock).not.toHaveBeenCalled()

  useAnalytics.getState().setConsent(true)
  await settle()
  const { id, queue } = useAnalytics.getState()
  expect(id).toMatch(/^[0-9a-f-]{36}$/)
  expect(queue).toEqual([])
  expect(sent().map((e) => [e.name, e.profileId])).toEqual([
    ['app_installed', id],
    ['onboarding_step', id],
  ])
  expect(sent()[1].properties).toMatchObject({ step: 'welcome', __deviceId: id, __ip: '127.0.0.1' })
  const [url, init] = fetchMock.mock.calls[0]
  expect(url).toBe(`${API}/track`)
  expect(init.headers).toMatchObject({ 'openpanel-client-id': expect.any(String), 'openpanel-client-secret': SECRET })
})

test('a no drops what was collected and stops tracking; the id is gone after a withdrawal', async () => {
  const { track, useAnalytics } = await load(API)
  track('app_installed')
  useAnalytics.getState().setConsent(false)
  track('app_opened')
  await settle()
  expect(fetchMock).not.toHaveBeenCalled()
  expect(useAnalytics.getState().queue).toEqual([])

  useAnalytics.getState().setConsent(true)
  const first = useAnalytics.getState().id
  useAnalytics.getState().setConsent(false)
  expect(useAnalytics.getState().id).toBeNull()
  useAnalytics.getState().setConsent(true)
  expect(useAnalytics.getState().id).not.toBe(first)
})

test('keeps events while offline or the server is down, drops refused ones', async () => {
  const { flushAnalytics, track, useAnalytics } = await load(API)
  useAnalytics.getState().setConsent(true)
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  track('app_opened')
  await settle()
  expect(useAnalytics.getState().queue).toHaveLength(1)

  fetchMock.mockResolvedValueOnce(answer(503))
  await flushAnalytics()
  expect(useAnalytics.getState().queue).toHaveLength(1)

  fetchMock.mockResolvedValueOnce(answer(400))
  await flushAnalytics()
  expect(useAnalytics.getState().queue).toEqual([])
})

test('marks events from the demo', async () => {
  const { track, useAnalytics, useSettings } = await load(API)
  useSettings.setState({ demo: true })
  useAnalytics.getState().setConsent(true)
  track('recipe_added', { source: 'manual' })
  await settle()
  expect(sent()[0].properties).toMatchObject({ source: 'manual', demo: true })
})

test.each([
  ['without an analytics server', undefined, SECRET],
  ['without the client secret', API, ''],
])('builds %s track nothing', async (_, url, secret) => {
  const { analyticsAvailable, track, useAnalytics } = await load(url, secret)
  useAnalytics.getState().setConsent(true)
  track('app_opened')
  await settle()
  expect(analyticsAvailable).toBe(false)
  expect(fetchMock).not.toHaveBeenCalled()
  expect(useAnalytics.getState().queue).toEqual([])
})
