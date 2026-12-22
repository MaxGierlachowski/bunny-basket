import { useEffect } from 'react'
import { AppState } from 'react-native'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SupportMessage } from '@shared/types.ts'
import { storage } from '@/store/storage'
import { ApiError, api } from './api'

/** Support chat with the team. The server passes it on to Chatwoot (server/src/support.ts). */
type Support = {
  messages: SupportMessage[]
  /** False when this server has no support chat. */
  available: boolean
  /** Newest message seen in the open chat. */
  seenId: number
}

export const useSupport = create<Support>()(
  persist((): Support => ({ messages: [], available: true, seenId: 0 }), { name: 'bunny-basket-support', storage, partialize: ({ seenId }) => ({ seenId }) }),
)

type Answer = { messages: SupportMessage[] }

export async function loadMessages() {
  try {
    const { messages } = await api<Answer>('/api/support/messages')
    useSupport.setState({ messages, available: true })
  } catch (e) {
    if (e instanceof ApiError && e.status === 503) useSupport.setState({ available: false })
  }
}

export async function sendMessage(text: string, email?: string | null) {
  const { messages } = await api<Answer>('/api/support/messages', { method: 'POST', body: { text, email: email ?? undefined } })
  useSupport.setState({ messages })
}

export function markSeen() {
  useSupport.setState((s) => ({ seenId: s.messages.at(-1)?.id ?? s.seenId }))
}

/** Whether the team answered since the chat was last open. */
export const useUnreadReply = () => useSupport((s) => s.messages.some((m) => m.fromTeam && m.id > s.seenId))

/** Looks for replies when the app starts and whenever it comes back to the front. */
export function useSupportReplies(active: boolean) {
  useEffect(() => {
    if (!active) return
    void loadMessages()
    const appState = AppState.addEventListener('change', (state) => state === 'active' && void loadMessages())
    return () => appState.remove()
  }, [active])
}
