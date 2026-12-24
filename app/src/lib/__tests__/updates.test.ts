import { AppState, Linking, Platform } from 'react-native'
import { closeDialog, useDialog } from '../dialog'
import { askedToday, checkForUpdate, isNewer, sourceOf, useAsked } from '../updates'

const DAY = 24 * 60 * 60_000
const mockNative = {
  install: jest.fn(),
  checkPlay: jest.fn(),
  startPlay: jest.fn(async () => true),
  finishPlay: jest.fn(async () => undefined),
}
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  // Arrow functions, because this runs before mockNative exists.
  requireOptionalNativeModule: () => ({
    install: () => mockNative.install(),
    checkPlay: () => mockNative.checkPlay(),
    startPlay: () => mockNative.startPlay(),
    finishPlay: () => mockNative.finishPlay(),
    addListener: () => ({ remove: () => undefined }),
  }),
}))
jest.mock('expo-application', () => ({ applicationId: 'io.mxgi.bunnybasket', nativeApplicationVersion: '1.0.0', nativeBuildVersion: '5' }))
jest.mock('@/store/storage', () => ({ storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } }))

const testFlight = { receipt: 'sandboxReceipt', profile: false, simulator: false }
const appStore = { ...testFlight, receipt: 'receipt' }

test('compares versions number by number', () => {
  expect(isNewer('1.10.0', '1.9.3')).toBe(true)
  expect(isNewer('1.0.1', '1.0')).toBe(true)
  expect(isNewer('6', '5')).toBe(true)
  expect(isNewer('10', '9')).toBe(true)
  expect(isNewer('1.0.0', '1.0')).toBe(false)
  expect(isNewer('1.0.0', '1.0.1')).toBe(false)
  expect(isNewer('undefined', '5')).toBe(false)
  expect(isNewer('6', '')).toBe(false)
})

test('knows the store a copy came from', () => {
  expect(sourceOf('android', { installer: 'com.android.vending' })).toBe('play')
  expect(sourceOf('android', { installer: 'com.google.android.packageinstaller' })).toBe('other')
  expect(sourceOf('android', { installer: null })).toBe('other')
  expect(sourceOf('ios', testFlight)).toBe('testFlight')
  expect(sourceOf('ios', appStore)).toBe('appStore')
  expect(sourceOf('ios', { ...testFlight, profile: true })).toBe('other')
  expect(sourceOf('ios', { ...appStore, simulator: true })).toBe('other')
  expect(sourceOf('ios', { ...testFlight, receipt: '' })).toBe('other')
  expect(sourceOf('web', {})).toBe('other')
})

test('stays quiet for a day about the same version only', () => {
  const now = Date.now()
  expect(askedToday({ key: 'update-6', at: now - DAY + 1000 }, 'update-6', now)).toBe(true)
  expect(askedToday({ key: 'update-6', at: now - DAY - 1000 }, 'update-6', now)).toBe(false)
  expect(askedToday({ key: 'update-6', at: now }, 'update-7', now)).toBe(false)
  // A clock that was set back must not silence the app for long.
  expect(askedToday({ key: 'update-6', at: now + 2 * DAY }, 'update-6', now)).toBe(false)
})

describe('checkForUpdate', () => {
  const realOS = Platform.OS
  const fetchMock = jest.fn()
  const answer = (body: object) => fetchMock.mockResolvedValue({ ok: true, json: async () => body })
  const title = () => useDialog.getState().dialog?.title
  const tap = (text: string) => useDialog.getState().dialog!.buttons.find((b) => b.text === text)!.onPress?.()
  let now = 1_800_000_000_000
  /** Each check happens an hour later, past the pause between two checks. */
  const check = (active = () => true) => {
    now += 60 * 60_000
    return checkForUpdate(active)
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(Date, 'now').mockImplementation(() => now)
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    AppState.currentState = 'active'
    globalThis.fetch = fetchMock
    now += 2 * DAY
    closeDialog()
    useAsked.setState({ key: '', at: 0 })
    Platform.OS = 'ios'
    Object.defineProperty(Platform, 'Version', { get: () => '18.2', configurable: true })
    mockNative.install.mockReturnValue(testFlight)
  })
  afterEach(() => {
    Platform.OS = realOS
    jest.restoreAllMocks()
  })

  test('TestFlight: asks, stays quiet after "Später", asks again the next day or for a newer build', async () => {
    answer({ version: '1.0.0', build: 6 })
    await check()
    expect(title()).toBe('Update verfügbar')
    closeDialog()
    await check()
    expect(title()).toBeUndefined()
    answer({ version: '1.0.0', build: 7 })
    await check()
    expect(title()).toBe('Update verfügbar')
    closeDialog()
    now += DAY
    await check()
    tap('Aktualisieren')
    expect(Linking.openURL).toHaveBeenCalledWith('itms-beta://beta.itunes.apple.com/v1/app/6850352480')
  })

  test('does not ask for the installed build, offline, or with a broken file', async () => {
    answer({ version: '1.0.0', build: 5 })
    await check()
    answer({})
    await check()
    fetchMock.mockResolvedValue({ ok: false, status: 404 })
    await check()
    fetchMock.mockRejectedValue(new Error('offline'))
    await check()
    expect(title()).toBeUndefined()
    expect(fetchMock).toHaveBeenCalledTimes(4)
  })

  test('App Store: silent while unpublished, then opens the store page', async () => {
    mockNative.install.mockReturnValue(appStore)
    answer({ results: [] })
    await check()
    expect(title()).toBeUndefined()
    answer({ results: [{ version: '1.1.0', minimumOsVersion: '99.0' }] })
    await check()
    expect(title()).toBeUndefined()
    answer({ results: [{ version: '1.1.0' }] })
    await check()
    tap('Aktualisieren')
    expect(Linking.openURL).toHaveBeenCalledWith('https://apps.apple.com/app/id6850352480')
  })

  test('Google Play: its own dialog, then the restart, the store page when Google fails', async () => {
    Platform.OS = 'android'
    mockNative.install.mockReturnValue({ installer: 'com.android.vending' })
    mockNative.checkPlay.mockResolvedValue({ state: 'available', versionCode: 6, flexible: true })
    await check()
    expect(mockNative.startPlay).toHaveBeenCalledTimes(1)
    expect(title()).toBeUndefined()
    await check()
    expect(mockNative.startPlay).toHaveBeenCalledTimes(1)
    mockNative.checkPlay.mockResolvedValue({ state: 'downloaded', versionCode: 6, flexible: true })
    await check()
    expect(title()).toBe('Update geladen')
    tap('Neu starten')
    expect(mockNative.finishPlay).toHaveBeenCalled()
    closeDialog()
    mockNative.checkPlay.mockResolvedValue({ state: 'available', versionCode: 7, flexible: true })
    mockNative.startPlay.mockRejectedValueOnce(new Error('no Play'))
    await check()
    await Promise.resolve()
    expect(title()).toBe('Update verfügbar')
    tap('Aktualisieren')
    expect(Linking.openURL).toHaveBeenCalledWith('market://details?id=io.mxgi.bunnybasket')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('an APK from elsewhere never asks', async () => {
    Platform.OS = 'android'
    mockNative.install.mockReturnValue({ installer: null })
    await check()
    expect(mockNative.checkPlay).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  test('waits for a calm moment and then asks without the usual pause', async () => {
    answer({ version: '1.0.0', build: 6 })
    let active = true
    fetchMock.mockImplementationOnce(async () => {
      active = false // The person opens a form while the check runs.
      return { ok: true, json: async () => ({ version: '1.0.0', build: 6 }) }
    })
    await check(() => active)
    expect(title()).toBeUndefined()
    await checkForUpdate(() => true)
    expect(title()).toBe('Update verfügbar')
  })
})
