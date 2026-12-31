import { LogtoProvider, UserScope, useLogto, type IdTokenClaims } from '@logto/rn'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useApp } from '@/store'
import { forgetAccountOnDevice, useSettings } from '@/store/settings'
import { hydrated } from '@/store/hydrated'
import { stopDemo } from './demo'
import { setTokenSource } from './api'
import { API_RESOURCE, LOGTO_APP_ID, LOGTO_ENDPOINT, REDIRECT_URI } from './config'
import { bindChat, forgetChat, useChat } from './buddyChat'
import { useSupport } from './support'
import { startAutoSync } from './sync'

const config = {
  endpoint: LOGTO_ENDPOINT,
  appId: LOGTO_APP_ID,
  resources: [API_RESOURCE],
  scopes: [UserScope.Email, UserScope.Profile],
}

type Auth = {
  ready: boolean
  signedIn: boolean
  /** Signed in to the demo (sample data, no account). */
  demo: boolean
  claims: IdTokenClaims | null
  /** Opens the Logto page: sign in, or straight to registration. */
  signIn: (screen?: 'signIn' | 'register') => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<Auth | null>(null)

function Bridge({ children }: { children: ReactNode }) {
  const { isInitialized, isAuthenticated, getAccessToken, getIdTokenClaims, signIn, signOut } = useLogto()
  const [claims, setClaims] = useState<IdTokenClaims | null>(null)
  const demo = useSettings((s) => s.demo)

  useEffect(() => {
    setTokenSource(async () => (isAuthenticated ? getAccessToken(API_RESOURCE) : null))
  }, [isAuthenticated, getAccessToken])

  useEffect(() => {
    if (!isAuthenticated || demo) return
    let stop: (() => void) | undefined
    Promise.all([getIdTokenClaims(), hydrated(useApp), hydrated(useSettings), hydrated(useChat)])
      .then(([c]) => {
        setClaims(c)
        // After the stores loaded: data of the previous account on this phone goes (store/settings.ts, Buddy's chat).
        useApp.getState().signedIn(c.sub)
        bindChat(c.sub)
        stop = startAutoSync()
      })
      .catch(() => undefined)
    return () => stop?.()
  }, [isAuthenticated, getIdTokenClaims, demo])

  const value = useMemo<Auth>(
    () => ({
      ready: isInitialized,
      signedIn: isAuthenticated || demo,
      demo,
      claims: isAuthenticated && !demo ? claims : null,
      signIn: (screen = 'signIn') => signIn({ redirectUri: REDIRECT_URI, firstScreen: screen }),
      signOut: async () => {
        if (demo) return stopDemo()
        await signOut(REDIRECT_URI).catch(() => undefined)
        // Records, preferences and AI connections of the account go; the account keeps them on the server.
        useApp.getState().reset()
        await forgetAccountOnDevice()
        useSupport.setState({ messages: [] })
        forgetChat()
      },
    }),
    [isInitialized, isAuthenticated, demo, claims, signIn, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <LogtoProvider config={config}>
      <Bridge>{children}</Bridge>
    </LogtoProvider>
  )
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth outside AuthProvider')
  return auth
}

/** Display name: the profile name, else the one from Logto, else the start of the e-mail. */
export function useDisplayName() {
  const { claims } = useAuth()
  const profileName = useApp((s) => s.profile.me?.name)
  return profileName || claims?.name || claims?.email?.split('@')[0] || ''
}
