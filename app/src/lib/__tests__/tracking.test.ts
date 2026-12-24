import { analytics, track } from '../analytics'
import { startTracking } from '../tracking'
import { useSettings } from '@/store/settings'

jest.mock('expo-router', () => ({ useSegments: () => [] }))
jest.mock('@/store/storage', () => ({ keyValue: { getItem: () => null, setItem: () => undefined }, storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } }))
jest.mock('../analytics', () => ({ ...jest.requireActual('../analytics'), track: jest.fn() }))

const settle = () => new Promise((done) => setTimeout(done, 0))
const names = () => jest.mocked(track).mock.calls.map(([name]) => name)

beforeEach(() => jest.mocked(track).mockClear())

test('a new install is counted once, before its first app open', async () => {
  await analytics.reload()
  useSettings.setState({ onboarded: false, demo: false })
  const stop = startTracking()
  await settle()
  stop()
  expect(names()).toEqual(['app_installed', 'app_opened'])
})

test('an update or a decided person only opens the app', async () => {
  await analytics.reload()
  useSettings.setState({ onboarded: true })
  const update = startTracking()
  await settle()
  update()
  await analytics.setConsent(false)
  useSettings.setState({ onboarded: false })
  const decided = startTracking()
  await settle()
  decided()
  expect(names()).toEqual(['app_opened', 'app_opened'])
})
