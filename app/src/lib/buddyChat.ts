import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { BuddyMessage, BuddyPage } from '@shared/buddy.ts'
import { newId } from '@/store'
import { storage } from '@/store/storage'
import { ApiError, api, errorText } from './api'
import { today } from './days'
import { dialog } from './dialog'
import { lang, t } from './i18n'
import { syncNow } from './sync'

/**
 * Buddy's chat: one endless conversation, stored on the server (server/src/buddy). This phone keeps the newest part
 * so the screen opens at once and stays readable offline. Answers run on the server; the app pulls what changed.
 */

type Chat = {
  /** The account the cache belongs to. Another account on this phone, even without signing out, starts empty. */
  owner: string | null
  /** Changes when the history was deleted (also on another phone): the cache is dropped then. */
  epoch: string | null
  /** Cursor for "what changed since". */
  rev: number
  /** Oldest first. */
  messages: BuddyMessage[]
  /** Older messages exist on the server. */
  more: boolean
  webSearch: boolean
  provider?: BuddyPage['provider']
  offline: boolean
  /** A send that did not arrive: the same text sent again keeps its id, so the server never runs it twice. */
  unsent: { clientId: string; text: string } | null
}

const KEEP = 200
const PAGE = 30

const empty = (owner: string | null = null): Chat => ({ owner, epoch: null, rev: 0, messages: [], more: false, webSearch: false, offline: false, unsent: null })

export const useChat = create<Chat>()(
  persist(() => empty(), {
    name: 'bunny-basket-buddy',
    storage,
    partialize: ({ owner, epoch, rev, messages, more, webSearch, provider, unsent }) => ({ owner, epoch, rev, messages: messages.slice(-KEEP), more: more || messages.length > KEEP, webSearch, provider, unsent }),
  }),
)

/** Signing in (also as another account without signing out): the cache of a different account goes. */
export function bindChat(userId: string) {
  if (useChat.getState().owner !== userId) useChat.setState(empty(userId))
}

/** Answers that arrive after the account changed belong to the previous person: they are dropped. */
const sameAccount = () => {
  const owner = useChat.getState().owner
  return () => useChat.getState().owner === owner
}

/** New and changed messages into the list, in the server's order. */
export function merge(list: BuddyMessage[], incoming: BuddyMessage[]) {
  const byId = new Map(list.map((m) => [m.id, m]))
  for (const m of incoming) byId.set(m.id, m)
  return [...byId.values()].sort((a, b) => a.seq - b.seq)
}

const apply = (incoming: BuddyMessage[]) => useChat.setState((s) => ({ messages: merge(s.messages, incoming), offline: false }))

const offline = (e: unknown, still = sameAccount()) => {
  if (still() && e instanceof ApiError && e.kind === 'offline') useChat.setState({ offline: true })
  return e
}

export const isBusy = (m: BuddyMessage) => m.status === 'running' || m.status === 'queued'

/** Fetches what changed since the cache, or the newest page when there is no cache or the history was deleted. */
export async function refresh() {
  const { owner, epoch, rev } = useChat.getState()
  const still = sameAccount()
  try {
    const page = await api<BuddyPage>(epoch ? `/api/buddy/messages?since=${rev}` : `/api/buddy/messages?limit=${PAGE}`)
    if (!still()) return
    if (page.epoch !== epoch) {
      const fresh = epoch ? await api<BuddyPage>(`/api/buddy/messages?limit=${PAGE}`) : page
      if (!still()) return
      useChat.setState({ ...empty(owner), epoch: fresh.epoch, rev: fresh.rev, messages: fresh.messages, more: fresh.more, webSearch: fresh.webSearch, provider: fresh.provider })
      return
    }
    apply(page.messages)
    useChat.setState({ rev: page.rev, webSearch: page.webSearch, provider: page.provider })
  } catch (e) {
    offline(e, still)
  }
}

/** Older messages when scrolling up. */
export async function loadOlder() {
  const { messages, more } = useChat.getState()
  if (!more || !messages.length) return
  const still = sameAccount()
  try {
    const page = await api<BuddyPage>(`/api/buddy/messages?before=${messages[0].seq}&limit=${PAGE}`)
    if (still()) useChat.setState((s) => ({ messages: merge(page.messages, s.messages), more: page.more }))
  } catch (e) {
    offline(e, still)
  }
}

/** Sends a message. Throws when it did not arrive; the text then stays in the input. */
export async function send(text: string) {
  const { unsent } = useChat.getState()
  const clientId = unsent?.text === text ? unsent.clientId : newId()
  useChat.setState({ unsent: { clientId, text } })
  const still = sameAccount()
  await syncNow().catch(() => undefined) // Buddy works with the recipes, plan and list on the server
  try {
    const res = await api<{ message: BuddyMessage; reply: BuddyMessage | null }>('/api/buddy/messages', { method: 'POST', body: { clientId, text, today: today(), lang } })
    if (!still()) return
    apply([res.message, ...(res.reply ? [res.reply] : [])])
    useChat.setState({ unsent: null })
  } catch (e) {
    throw offline(e, still)
  }
}

/** Runs an action and takes the message it returns; a refusal is shown as a dialog. */
async function act(path: string, body: object = {}) {
  const still = sameAccount()
  try {
    const res = await api<{ message?: BuddyMessage; reply?: BuddyMessage }>(path, { method: 'POST', body })
    if (!still()) return
    apply([res.message ?? res.reply].filter((m): m is BuddyMessage => !!m))
    await syncNow().catch(() => undefined) // the change reaches this phone's lists right away
  } catch (e) {
    if (!still()) return
    dialog(t('Das ging nicht'), errorText(offline(e, still)))
    await refresh()
  }
}

export const stop = () => act('/api/buddy/stop').then(refresh)
export const retry = (id: string) => act(`/api/buddy/messages/${id}/retry`, { today: today(), lang })
export const confirmAction = (id: string, approve: boolean, choice?: number) => act(`/api/buddy/actions/${id}/confirm`, { approve, ...(choice !== undefined && { choice }) })
export const undoAction = (id: string) => act(`/api/buddy/actions/${id}/undo`)

export async function clearHistory() {
  const still = sameAccount()
  try {
    await api('/api/buddy/history', { method: 'DELETE' })
    if (!still()) return
    useChat.setState(empty(useChat.getState().owner))
    await refresh()
  } catch (e) {
    dialog(t('Das ging nicht'), errorText(offline(e)))
  }
}

/** Signing out: the conversation stays in the account, not on the phone. */
export const forgetChat = () => useChat.setState(empty())
