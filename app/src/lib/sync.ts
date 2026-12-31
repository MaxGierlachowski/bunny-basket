import { AppState as RNAppState } from 'react-native'
import { create } from 'zustand'
import type { SyncResponse } from '@shared/sync.ts'
import { KINDS, localChanges, removeStarterRecipes, useApp } from '@/store'
import { adoptDeviceSettings } from '@/store/prefs'
import { today } from './days'
import { ApiError, api } from './api'
import { repairImports } from './repairImports'

/**
 * Pull and push with the server: send everything changed since the last sync, merge the answer (newer wins).
 * One run at a time; a request while one runs queues exactly one more run.
 */
export const useSyncStatus = create<{ status: 'idle' | 'syncing' | 'offline' | 'error' }>(() => ({ status: 'idle' }))

let applying = false
let running: Promise<boolean> | null = null
let queued = false

async function syncOnce() {
  // Taken before reading the store: anything changed while the request runs goes out next time.
  const startedAt = new Date(Date.now() - 1).toISOString()
  const state = useApp.getState()
  const changes = localChanges(state)
  useSyncStatus.setState({ status: 'syncing' })
  try {
    let cursor = state.sync.cursor
    for (let i = 0; i === 0 || i < changes.length; i += 500) {
      const data = await api<SyncResponse>('/api/sync', { method: 'POST', body: { cursor, changes: changes.slice(i, i + 500), kinds: KINDS } })
      // Joined another household: pull everything of it again, and push all local data into it.
      if (state.sync.householdId && data.householdId !== state.sync.householdId) {
        useApp.setState({ sync: { cursor: 0, lastSyncedAt: null, householdId: data.householdId } })
        queued = true
        return true
      }
      applying = true
      useApp.getState().applySync(data, i + 500 >= changes.length ? startedAt : (useApp.getState().sync.lastSyncedAt ?? ''))
      applying = false
      cursor = data.cursor
    }
    removeStarterRecipes(today())
    repairImports()
    adoptDeviceSettings()
    useSyncStatus.setState({ status: 'idle' })
    return true
  } catch (e) {
    applying = false
    const kind = e instanceof ApiError ? e.kind : 'server'
    useSyncStatus.setState({ status: kind === 'offline' ? 'offline' : kind === 'unauthorized' ? 'idle' : 'error' })
    return false
  }
}

export function syncNow(): Promise<boolean> {
  if (running) {
    queued = true
    return running
  }
  running = (async () => {
    let ok: boolean
    do {
      queued = false
      ok = await syncOnce()
    } while (queued && ok)
    return ok
  })().finally(() => {
    running = null
  })
  return running
}

let timer: ReturnType<typeof setTimeout> | undefined
const later = (ms: number) => {
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), ms)
}

/** Syncs on start, when the app comes back, every minute while open and 2 s after local changes. */
export function startAutoSync() {
  const offStore = useApp.subscribe((s, prev) => {
    if (applying || s.sync !== prev.sync) return
    later(2000)
  })
  const appState = RNAppState.addEventListener('change', (state) => {
    if (state === 'active') void syncNow()
  })
  const interval = setInterval(() => {
    if (RNAppState.currentState === 'active') void syncNow()
  }, 60_000)
  void syncNow()
  return () => {
    offStore()
    appState.remove()
    clearInterval(interval)
    clearTimeout(timer)
  }
}
