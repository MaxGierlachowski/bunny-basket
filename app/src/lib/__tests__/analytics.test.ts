import type * as Analytics from '../analytics'
import type * as Settings from '@/store/settings'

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
  const { analytics, track } = await load(API)
  track('app_installed')
  track('onboarding_step', { step: 'welcome' })
  await settle()
  expect(fetchMock).not.toHaveBeenCalled()

  void analytics.setConsent(true)
  await settle()
  const { id } = analytics.getState()
  expect(id).toMatch(/^[0-9a-f-]{36}$/)
  expect(analytics.pending()).toEqual([])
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
  const { analytics, track } = await load(API)
  track('app_installed')
  void analytics.setConsent(false)
  track('app_opened')
  await settle()
  expect(fetchMock).not.toHaveBeenCalled()
  expect(analytics.pending()).toEqual([])

  void analytics.setConsent(true)
  const first = analytics.getState().id
  void analytics.setConsent(false)
  expect(analytics.getState().id).toBeNull()
  void analytics.setConsent(true)
  expect(analytics.getState().id).not.toBe(first)
})

test('keeps events while offline or the server is down, drops refused ones', async () => {
  const { analytics, track } = await load(API)
  void analytics.setConsent(true)
  fetchMock.mockRejectedValueOnce(new Error('offline'))
  track('app_opened')
  await settle()
  expect(analytics.pending()).toHaveLength(1)

  fetchMock.mockResolvedValueOnce(answer(503))
  await analytics.flush()
  expect(analytics.pending()).toHaveLength(1)

  fetchMock.mockResolvedValueOnce(answer(400))
  await analytics.flush()
  expect(analytics.pending()).toEqual([])
})

test('marks events from the demo', async () => {
  const { analytics, track, useSettings } = await load(API)
  useSettings.setState({ demo: true })
  void analytics.setConsent(true)
  track('recipe_added', { source: 'manual' })
  await settle()
  expect(sent()[0].properties).toMatchObject({ source: 'manual', demo: true })
})

test.each([
  ['without an analytics server', undefined, SECRET],
  ['without the client secret', API, ''],
])('builds %s track nothing', async (_, url, secret) => {
  const { analytics, analyticsAvailable, track } = await load(url, secret)
  void analytics.setConsent(true)
  track('app_opened')
  await settle()
  expect(analyticsAvailable).toBe(false)
  expect(fetchMock).not.toHaveBeenCalled()
  expect(analytics.pending()).toEqual([])
})
