import { watchVisits } from '@mxgi/app-kit/native'
import { useScreenViews } from '@mxgi/app-kit/screens'
import { useEffect } from 'react'
import { useApp } from '@/store'
import { useSettings } from '@/store/settings'
import { analytics, track } from './analytics'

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
  let stop: (() => void) | undefined
  let stopped = false
  void Promise.all([analytics.ready, hydrated(useSettings), hydrated(useApp)]).then(() => {
    if (stopped) return
    // Undecided and not set up yet: a new install. After an update the onboarding is already done.
    if (analytics.getState().consent === null && !useSettings.getState().onboarded) track('app_installed')
    stop = watchVisits({ opened: appOpened, returned: () => void analytics.flush() })
  })
  return () => {
    stopped = true
    stop?.()
  }
}

/** App opens and every screen by its route pattern ("/recipe/[id]"), so no ids are sent. Mounted once in the root layout. */
export function useTracking() {
  useScreenViews(track)
  useEffect(() => startTracking(), [])
}
