import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import type { AiConnections } from '@shared/buddy.ts'
import type { SyncRecord } from '@shared/sync.ts'
import { DialogHost } from '@/components/DialogHost'
import { NoKey } from '@/components/NoKey'
import AiSettingsScreen from '@/app/settings/ai'
import { askAboutLocalKeys, signOutText } from '@/lib/account'
import { api } from '@/lib/api'
import { syncNow } from '@/lib/sync'
import { localChanges, useApp } from '@/store'
import { prefs, setPref, usePref } from '@/store/prefs'
import { forgetAccountOnDevice, useSettings } from '@/store/settings'

const mockStored = new Map<string, string>()
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: { getItem: async (k: string) => mockStored.get(k) ?? null, setItem: async (k: string, v: string) => void mockStored.set(k, v), removeItem: async (k: string) => void mockStored.delete(k) },
}))
const mockSecure = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockSecure.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockSecure.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockSecure.delete(k)),
}))
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), api: jest.fn() }))
jest.mock('@/components/Bunny', () => ({ Bunny: () => null }))
jest.mock('lucide-react-native', () => new Proxy({}, { get: () => () => null }))
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn() } }))
jest.mock('@/theme/colors', () => ({ useThemeColors: () => ({ ink: '#000', ink3: '#999', primary: '#f60' }) }))
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }))
jest.mock('@/lib/health', () => ({ deleteMeal: jest.fn(), writeMeal: jest.fn() }))
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined', granted: false })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: false })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  setNotificationChannelAsync: jest.fn(async () => undefined),
}))

const mockApi = api as jest.Mock
const KEY = 'sk-from-build-8-0815'
const setting = (id: string, value: unknown, minute = 0): SyncRecord => ({ kind: 'setting', id, updatedAt: new Date(Date.UTC(2026, 11, 30, 12, minute)).toISOString(), data: { id, value } })
const noAi: AiConnections = { available: true, buddy: null, photos: null }

/** The server: answers sync with `records` once, records what the app sent. */
function server(records: SyncRecord[] = [], ai: AiConnections = noAi) {
  const sent: { path: string; body: any }[] = []
  mockApi.mockImplementation(async (path: string, options: { body?: any } = {}) => {
    sent.push({ path, body: options.body })
    if (path === '/api/sync') return { cursor: 1, householdId: 'h1', records: records.splice(0) }
    if (path === '/api/ai/connections') return ai
    if (path.startsWith('/api/ai/connections/')) return { provider: options.body.provider, hint: options.body.key.slice(-4), usable: true }
  })
  return sent
}

/** A phone that ran build 8: everything in the device settings, the key in the secure store. */
async function phoneFromBuild8(values: object) {
  mockStored.set('bunny-basket-settings', JSON.stringify({ version: 0, state: { onboarded: true, demo: false, health: false, ...values } }))
  await useSettings.persist.rehydrate()
}

beforeEach(async () => {
  mockStored.clear()
  mockSecure.clear()
  mockApi.mockReset()
  useApp.getState().reset()
  useApp.getState().signedIn('anna')
  useSettings.setState({ legacy: undefined, keyUpload: undefined, onboarded: true })
})

const settingChanges = () => localChanges(useApp.getState()).filter((c) => c.kind === 'setting')

test('a second phone gets the account\'s preferences with the first sync and sends no defaults', async () => {
  const sent = server([setting('appearance', 'dark'), setting('reminders', false), setting('photoMode', 'nonsense')])
  await syncNow()
  expect(sent[0].body.kinds).toContain('setting')
  expect(prefs()).toMatchObject({ appearance: 'dark', reminders: false, photoMode: 'device', nudges: true })
  expect(settingChanges()).toEqual([])
})

test('a fresh install never overwrites the account: only what the person changes goes out', async () => {
  server([setting('appearance', 'dark'), setting('nudges', false)])
  await syncNow()
  setPref('bunnyMoments', 'viel')
  expect(settingChanges().map((c) => c.data)).toEqual([{ id: 'bunnyMoments', value: 'viel' }])
})

test('on the first sync after the update the phone\'s values become the account\'s, if it has none', async () => {
  await phoneFromBuild8({ appearance: 'dark', bunnyMoments: 'aus', nudges: false, reminders: true, goalShown: '2026-12-30', vision: { mode: 'same', connected: false } })
  expect(useSettings.getState().legacy?.prefs).toMatchObject({ appearance: 'dark', photoMode: 'same' })
  server([])
  await syncNow()
  expect(prefs()).toMatchObject({ appearance: 'dark', bunnyMoments: 'aus', nudges: false, photoMode: 'same' })
  expect(settingChanges()).toHaveLength(6)
  expect(useSettings.getState().legacy?.prefs).toBeUndefined()
})

test('per preference: the account keeps what it has and gets the old values it does not have', async () => {
  await phoneFromBuild8({ appearance: 'light', nudges: false })
  server([setting('appearance', 'dark')])
  await syncNow()
  expect(prefs()).toMatchObject({ appearance: 'dark', nudges: false })
  expect(settingChanges().map((c) => c.data)).toEqual([{ id: 'nudges', value: false }])
})

test('until the first sync the phone keeps its old values, also offline', async () => {
  await phoneFromBuild8({ appearance: 'dark', reminders: false, goalShown: '2026-12-30' })
  mockApi.mockRejectedValue(new (jest.requireActual('@/lib/api').ApiError)('offline', 0, 'offline'))
  await syncNow()
  expect(prefs()).toMatchObject({ appearance: 'dark', reminders: false, goalShown: '2026-12-30' })
  const { result } = await renderHook(() => usePref('goalShown'))
  expect(result.current).toBe('2026-12-30') // Today does not show the moment again, so nothing is written
  expect(settingChanges()).toEqual([])
  expect(useSettings.getState().legacy?.prefs).toBeDefined()
})

test('a change before the first sync does not cost the other old values', async () => {
  await phoneFromBuild8({ appearance: 'dark', nudges: false, bunnyMoments: 'aus' })
  setPref('bunnyMoments', 'viel') // offline, before the first sync
  server([])
  await syncNow()
  expect(prefs()).toMatchObject({ appearance: 'dark', nudges: false, bunnyMoments: 'viel' })
  expect(useSettings.getState().legacy?.prefs).toBeUndefined()
})

test('another account on this phone without signing out gets nothing of the previous one', async () => {
  await phoneFromBuild8({ appearance: 'dark', ai: { provider: 'openai', connected: true } })
  mockSecure.set('ai-key', KEY)
  useSettings.setState({ keyUpload: 'no' })
  useApp.getState().signedIn('ben')
  await waitFor(() => expect(mockSecure.has('ai-key')).toBe(false))
  expect(useSettings.getState()).toMatchObject({ legacy: undefined, keyUpload: undefined })
  expect(prefs().appearance).toBe('system')
  const sent = server()
  await withDialogs()
  await act(() => askAboutLocalKeys(noAi))
  expect(screen.queryByText('Schlüssel im Konto speichern?')).toBeNull()
  expect(sent).toEqual([])
})

test('the first start after the update with the same account keeps the old data', async () => {
  await phoneFromBuild8({ appearance: 'dark', ai: { provider: 'openai', connected: true } })
  mockSecure.set('ai-key', KEY)
  useApp.getState().signedIn('anna')
  await new Promise((done) => setTimeout(done, 0))
  expect(mockSecure.get('ai-key')).toBe(KEY)
  expect(useSettings.getState().legacy).toMatchObject({ prefs: { appearance: 'dark' }, keys: { buddy: { provider: 'openai' } } })
  expect(prefs().appearance).toBe('dark')
})

test('signing out with a key only on this phone says that it is deleted here', async () => {
  expect(signOutText()).not.toMatch(/gelöscht/)
  await oldPhoneWithKey()
  expect(signOutText()).toMatch(/nur auf diesem Handy.*gelöscht/)
})

test('signing out leaves nothing of the account for the next one on this phone', async () => {
  await phoneFromBuild8({ appearance: 'dark', ai: { provider: 'openai', connected: true } })
  mockSecure.set('ai-key', KEY)
  server([setting('nudges', false)])
  await syncNow()
  useApp.setState({ ai: { available: true, buddy: { provider: 'openai', hint: '0815', usable: true }, photos: null } })

  useApp.getState().reset() // what signOut does, with:
  await forgetAccountOnDevice()
  useApp.getState().signedIn('ben')
  expect(prefs()).toMatchObject({ appearance: 'system', nudges: true })
  expect(useApp.getState().ai).toBeNull()
  expect(mockSecure.has('ai-key')).toBe(false)
  expect(useSettings.getState().legacy).toBeUndefined()
  expect(mockApi.mock.calls.some(([path, o]) => path.startsWith('/api/ai/connections') && o?.method === 'DELETE')).toBe(false)
})

const safeArea = { frame: { x: 0, y: 0, width: 393, height: 852 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }
const withDialogs = () => render(<SafeAreaProvider initialMetrics={safeArea}><DialogHost /><NoKey what="Buddy" /></SafeAreaProvider>)

async function oldPhoneWithKey() {
  await phoneFromBuild8({ ai: { provider: 'mistral', model: 'mistral-small', connected: true } })
  mockSecure.set('ai-key', KEY)
}

test('consent yes: the key is uploaded, confirmed and deleted from the phone', async () => {
  await oldPhoneWithKey()
  const sent = server()
  await withDialogs()
  await act(() => askAboutLocalKeys(noAi))
  expect(screen.getByText('Schlüssel im Konto speichern?')).toBeTruthy()
  expect(sent.filter((s) => s.path.startsWith('/api/ai/connections/'))).toEqual([]) // nothing before the yes

  await fireEvent.press(screen.getByText('Speichern'))
  await waitFor(() => expect(screen.getByText('Gespeichert')).toBeTruthy())
  expect(sent.find((s) => s.path === '/api/ai/connections/buddy')?.body).toEqual({ provider: 'mistral', model: 'mistral-small', key: KEY })
  expect(mockSecure.has('ai-key')).toBe(false)
  expect(useSettings.getState()).toMatchObject({ keyUpload: 'yes', legacy: { keys: {} } })
  expect(useApp.getState().ai?.buddy).toEqual({ provider: 'mistral', hint: '0815', usable: true })
})

test('consent no: the key stays on the phone, AI features ask to save it first, the button does', async () => {
  await oldPhoneWithKey()
  const sent = server()
  await withDialogs()
  await act(() => askAboutLocalKeys(noAi))
  await fireEvent.press(screen.getByText('Nicht speichern'))

  expect(useSettings.getState().keyUpload).toBe('no')
  expect(mockSecure.get('ai-key')).toBe(KEY)
  expect(sent.filter((s) => s.path.startsWith('/api/ai/connections/'))).toEqual([])
  expect(screen.getByText('Schlüssel erst im Konto speichern')).toBeTruthy()

  await act(() => askAboutLocalKeys(noAi)) // asked only once
  expect(screen.queryByText('Schlüssel im Konto speichern?')).toBeNull()

  await fireEvent.press(screen.getByText('Schlüssel im Konto speichern'))
  await waitFor(() => expect(mockSecure.has('ai-key')).toBe(false))
  expect(sent.find((s) => s.path === '/api/ai/connections/buddy')?.body.key).toBe(KEY)
})

test('an account that already has a key: the phone\'s copy goes without asking, nothing is uploaded', async () => {
  await oldPhoneWithKey()
  const sent = server()
  await withDialogs()
  await act(() => askAboutLocalKeys({ available: true, buddy: { provider: 'openai', hint: 'abcd', usable: true }, photos: null }))
  expect(screen.queryByText('Schlüssel im Konto speichern?')).toBeNull()
  expect(mockSecure.has('ai-key')).toBe(false)
  expect(sent).toEqual([])
})

test('reminders on in the account, a new phone says no: only this phone has none, the account stays on', async () => {
  jest.useFakeTimers()
  const Notifications = jest.requireMock('expo-notifications')
  const { useReminders } = jest.requireActual('@/lib/reminders')
  await renderHook(() => useReminders(true))
  await act(() => jest.advanceTimersByTimeAsync(2500))
  jest.useRealTimers()
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalled()
  expect(prefs().reminders).toBe(true)
  expect(settingChanges()).toEqual([])
})

test('saving another provider keeps the confirmation visible', async () => {
  const sent = server()
  await render(<SafeAreaProvider initialMetrics={safeArea}><AiSettingsScreen /></SafeAreaProvider>)
  await fireEvent.press(screen.getByText('Anthropic'))
  await fireEvent.changeText(screen.getByPlaceholderText('sk-ant-...'), 'sk-ant-new-key-4242')
  await fireEvent.press(screen.getByText('Speichern'))
  await waitFor(() => expect(sent.some((s) => s.path === '/api/ai/connections/buddy')).toBe(true))
  await waitFor(() => expect(screen.getByText('Schlüssel gespeichert, endet auf 4242')).toBeTruthy())
  expect(screen.getByText('Gespeichert')).toBeTruthy()
})
