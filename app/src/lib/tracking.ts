import { useSegments } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useApp } from '@/store'
import { useSettings } from '@/store/settings'
import { flushAnalytics, track, useAnalytics } from './analytics'

/** Coming back sooner than this (the login page, a permission dialog, a glance elsewhere) is the same visit. */
const NEW_VISIT_MS = 5 * 60_000

type Persisted = { persist: { hasHydrated: () => boolean; onFinishHydration: (listener: () => void) => () => void } }
const hydrated = (store: Persisted) =>
  new Promise<void>((done) => {
    if (store.persist.hasHydrated()) return done()
    const stop = store.persist.onFinishHydration(() => {
      stop()
      done()
    })
  })

const appOpened = () => {
  const { demo } = useSettings.getState()
  track('app_opened', { signed_in: !!useApp.getState().userId && !demo })
}

/** The first start, app opens, and a retry of unsent events on every return. Returns the cleanup. */
export function startTracking(): () => void {
  let stopped = false
  void Promise.all([hydrated(useAnalytics), hydrated(useSettings), hydrated(useApp)]).then(() => {
    if (stopped) return
    // Undecided and not set up yet: a new install. After an update the onboarding is already done.
    if (useAnalytics.getState().consent === null && !useSettings.getState().onboarded) track('app_installed')
    appOpened()
  })
  let leftAt = 0
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'background') leftAt = Date.now()
    if (state !== 'active' || !leftAt) return
    if (Date.now() - leftAt > NEW_VISIT_MS) appOpened()
    leftAt = 0
    void flushAnalytics()
  })
  return () => {
    stopped = true
    sub.remove()
  }
}

/** App opens and every screen by its route pattern ("/recipe/[id]"), so no ids are sent. Mounted once in the root layout. */
export function useTracking() {
  const path = `/${useSegments().filter((s) => !s.startsWith('(')).join('/')}`
  useEffect(() => track('screen_view', { __path: path }), [path])
  useEffect(() => startTracking(), [])
}
