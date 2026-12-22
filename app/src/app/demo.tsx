import { Redirect, useLocalSearchParams, type Href } from 'expo-router'
import { useEffect } from 'react'
import { useAuth } from '@/lib/auth'
import { startDemo } from '@/lib/demo'

/** Where ?screen= opens, for store screenshots. */
const SCREENS: Record<string, Href> = {
  heute: '/',
  plan: '/plan',
  rezepte: '/rezepte',
  rezept: '/recipe/demo-linsencurry',
  liste: '/liste',
}

/**
 * bunny-basket://demo starts the demo mode without the welcome screen (for reviewers and screenshots),
 * ?screen=heute|plan|rezepte|rezept|liste opens a screen of it. Ignored while signed in to an account.
 */
export default function DemoRoute() {
  const { ready, signedIn, demo } = useAuth()
  const { screen } = useLocalSearchParams<{ screen?: string }>()
  const start = ready && !signedIn
  useEffect(() => {
    if (start) startDemo()
  }, [start])
  if (!ready || !signedIn) return null
  return <Redirect href={(demo && screen && SCREENS[screen]) || '/'} />
}
