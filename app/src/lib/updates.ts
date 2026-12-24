import * as Application from 'expo-application'
import { type NativeModule, requireOptionalNativeModule } from 'expo'
import { getLocales } from 'expo-localization'
import { useSegments } from 'expo-router'
import { useEffect } from 'react'
import { AppState, Keyboard, Linking, Platform } from 'react-native'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { storage } from '@/store/storage'
import { analyticsAvailable, useAnalytics } from './analytics'
import { APP_STORE_ID, TESTFLIGHT_FILE } from './config'
import { dialog, useDialog } from './dialog'
import { t } from './i18n'

/** Tells people about a newer version in the store this copy came from (docs/updates.md). */

/** What the phone knows about this installation: the installing app on Android, traces of the signature on iOS. */
export type Install = { installer?: string | null; receipt?: string; profile?: boolean; simulator?: boolean }
type PlayUpdate = { state: 'none' | 'available' | 'downloaded'; versionCode: number; flexible: boolean }

declare class StoreUpdates extends NativeModule<{ onDownloaded: () => void }> {
  install(): Install
  /** Android only: Google's Play In-App Updates. */
  checkPlay(): Promise<PlayUpdate>
  startPlay(): Promise<boolean>
  finishPlay(): Promise<void>
}

/** app/modules/store-updates. Missing on the web and in tests. */
const native = requireOptionalNativeModule<StoreUpdates>('StoreUpdates')

export type Source = 'play' | 'appStore' | 'testFlight' | 'other'

/** The store this copy came from. "other" (APK, Xcode, simulator, web) never asks. */
export function sourceOf(os: string, { installer, receipt, profile, simulator }: Install): Source {
  if (os === 'android') return installer === 'com.android.vending' ? 'play' : 'other'
  if (os !== 'ios' || simulator || profile) return 'other'
  return receipt === 'sandboxReceipt' ? 'testFlight' : receipt === 'receipt' ? 'appStore' : 'other'
}

/** Compares "1.10.0" with "1.9" number by number. Anything that is not a version is never newer. */
export function isNewer(candidate: string, installed: string) {
  if (![candidate, installed].every((v) => /^\d+(\.\d+)*$/.test(v))) return false
  const [a, b] = [candidate, installed].map((v) => v.split('.').map(Number))
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0)
    if (difference) return difference > 0
  }
  return false
}

const DAY = 24 * 60 * 60_000
/** Coming back to the app sooner than this does not ask the store again. */
const PAUSE = 15 * 60_000

/** The last question and when it was shown. */
type Asked = { key: string; at: number }
export const useAsked = create<Asked>()(persist((): Asked => ({ key: '', at: 0 }), { name: 'bunny-basket-updates', storage }))

/** One question per version and day, whatever the answer was. A newer version may ask right away. */
export const askedToday = (asked: Asked, key: string, now = Date.now()) => asked.key === key && Math.abs(now - asked.at) < DAY

type Offer = { key: string; show: () => void }

/** Our own dialog. "Später" only closes it, the day of quiet starts when it is shown. */
const ask = (title: string, message: string, action: string, onPress: () => void) =>
  dialog(title, message, [
    { text: action, onPress },
    { text: t('Später'), style: 'cancel' },
  ])

const askForUpdate = (message: string, urls: string[]) => ask(t('Update verfügbar'), message, t('Aktualisieren'), () => void open(urls))

/** Opens the first address the phone can handle. */
async function open(urls: string[]) {
  for (const url of urls) {
    try {
      await Linking.openURL(url)
      return
    } catch {
      // Try the next one.
    }
  }
}

const versionText = (version: string) => t('Version {version} ist da. Mit einem Tipp geht es zum Update.', { version })

async function json<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`${response.status}`)
  return (await response.json()) as T
}

async function playOffer(): Promise<Offer | null> {
  const { state, versionCode, flexible } = await native!.checkPlay()
  if (state === 'downloaded')
    return {
      key: `restart-${versionCode}`,
      show: () => ask(t('Update geladen'), t('Starte Bunny Basket neu, um es fertig zu installieren.'), t('Neu starten'), () => void native!.finishPlay().catch(() => undefined)),
    }
  if (state === 'none') return null
  const id = Application.applicationId
  const storePage = () => askForUpdate(t('Eine neue Version ist bei Google Play.'), [`market://details?id=${id}`, `https://play.google.com/store/apps/details?id=${id}`])
  // Google brings its own dialog. Only when it cannot open, ours leads to the store page.
  return { key: `update-${versionCode}`, show: () => (flexible ? void native!.startPlay().catch(storePage) : storePage()) }
}

type Lookup = { results: { version: string; minimumOsVersion?: string }[] }

async function appStoreOffer(): Promise<Offer | null> {
  // The answer is per country and empty where the app is not on sale. Austria is its home.
  for (const country of new Set([getLocales()[0]?.regionCode ?? 'AT', 'AT'])) {
    const { results } = await json<Lookup>(`https://itunes.apple.com/lookup?bundleId=${Application.applicationId}&country=${country}`)
    const app = results[0]
    if (!app) continue
    if (!isNewer(app.version, Application.nativeApplicationVersion ?? '')) return null
    // This iPhone could not install it.
    if (app.minimumOsVersion && isNewer(app.minimumOsVersion, String(Platform.Version))) return null
    return { key: `update-${app.version}`, show: () => askForUpdate(versionText(app.version), [`https://apps.apple.com/app/id${APP_STORE_ID}`]) }
  }
  return null
}

async function testFlightOffer(): Promise<Offer | null> {
  const { version, build } = await json<{ version: string; build: number }>(TESTFLIGHT_FILE)
  if (!isNewer(String(build), Application.nativeBuildVersion ?? '')) return null
  return {
    key: `update-${build}`,
    show: () => askForUpdate(versionText(`${version} (${build})`), [`itms-beta://beta.itunes.apple.com/v1/app/${APP_STORE_ID}`, 'itms-beta://']),
  }
}

const offers: Record<Source, () => Promise<Offer | null>> = {
  play: playOffer,
  appStore: appStoreOffer,
  testFlight: testFlightOffer,
  other: async () => null,
}

/** Nothing else is going on: app in front, no keyboard, no open dialog or question about usage data. */
const calm = () =>
  AppState.currentState === 'active' &&
  !Keyboard.isVisible() &&
  !useDialog.getState().dialog &&
  !(analyticsAvailable && useAnalytics.getState().consent === null) &&
  useAsked.persist.hasHydrated()

let running = false
let checkedAt = 0

// The download runs while the app is used. Outside the tabs the next visit to them offers the restart.
native?.addListener('onDownloaded', () => {
  checkedAt = 0
})

/** Looks for an update and asks, if `active` still holds by then. Every error (offline, no store) stays silent. */
export async function checkForUpdate(active: () => boolean) {
  const free = () => active() && calm()
  if (!native || running || !free() || Math.abs(Date.now() - checkedAt) < PAUSE) return
  running = true
  try {
    checkedAt = Date.now()
    const offer = await offers[sourceOf(Platform.OS, native.install())]()
    if (!offer || askedToday(useAsked.getState(), offer.key)) return
    if (!free()) {
      checkedAt = 0 // Bad moment, try again at the next one.
      return
    }
    useAsked.setState({ key: offer.key, at: Date.now() })
    offer.show()
  } catch {
    // The next visit tries again.
  } finally {
    running = false
  }
}

/** Checks on start and on every return, only on the main tabs: never over the setup, a form, the scanner or cooking. */
export function useUpdates(signedIn: boolean) {
  const active = useSegments()[0] === '(tabs)' && signedIn
  useEffect(() => {
    if (!active || !native) return
    let mounted = true
    const check = () => void checkForUpdate(() => mounted)
    // Lets the page settle and other questions (reminders) go first.
    const timer = setTimeout(check, 4000)
    const appState = AppState.addEventListener('change', (state) => state === 'active' && check())
    const downloaded = native.addListener('onDownloaded', check)
    return () => {
      mounted = false
      clearTimeout(timer)
      appState.remove()
      downloaded.remove()
    }
  }, [active])
}
