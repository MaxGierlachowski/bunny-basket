import { track, useAnalytics } from '../analytics'
import { startTracking } from '../tracking'
import { useSettings } from '@/store/settings'

jest.mock('expo-router', () => ({ useSegments: () => [] }))
jest.mock('@/store/storage', () => ({ storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } }))
jest.mock('../analytics', () => ({ ...jest.requireActual('../analytics'), track: jest.fn(), flushAnalytics: jest.fn() }))

const settle = () => new Promise((done) => setTimeout(done, 0))
const names = () => jest.mocked(track).mock.calls.map(([name]) => name)

beforeEach(() => jest.mocked(track).mockClear())

test('a new install is counted once, before its first app open', async () => {
  useAnalytics.setState({ consent: null })
  useSettings.setState({ onboarded: false, demo: false })
  const stop = startTracking()
  await settle()
  stop()
  expect(names()).toEqual(['app_installed', 'app_opened'])
})

test('an update or a decided person only opens the app', async () => {
  useAnalytics.setState({ consent: null })
  useSettings.setState({ onboarded: true })
  const update = startTracking()
  await settle()
  update()
  useAnalytics.setState({ consent: false })
  useSettings.setState({ onboarded: false })
  const decided = startTracking()
  await settle()
  decided()
  expect(names()).toEqual(['app_opened', 'app_opened'])
})
