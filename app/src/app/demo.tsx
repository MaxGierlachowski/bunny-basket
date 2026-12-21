import { Redirect } from 'expo-router'
import { useEffect } from 'react'
import { useAuth } from '@/lib/auth'
import { startDemo } from '@/lib/demo'

/** bunnybasket://demo starts the demo mode without the welcome screen (for reviewers and screenshots). Ignored while signed in. */
export default function DemoRoute() {
  const { ready, signedIn, demo } = useAuth()
  const start = ready && !signedIn
  useEffect(() => {
    if (start) startDemo()
  }, [start])
  return ready && (signedIn || demo) ? <Redirect href="/" /> : null
}
