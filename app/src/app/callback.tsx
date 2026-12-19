import { Redirect } from 'expo-router'
import { useAuth } from '@/lib/auth'
import { useSettings } from '@/store/settings'

/**
 * Logto sends the browser back to bunnybasket://callback. The sign in itself is finished by the auth session;
 * when Android also hands the link to the router (already signed in at Logto), this route goes to the right start.
 * Never "/" blindly: while a guard hides the tabs, the router could fall back to this route again.
 */
export default function Callback() {
  const { signedIn } = useAuth()
  const onboarded = useSettings((s) => s.onboarded)
  return <Redirect href={!signedIn ? '/welcome' : onboarded ? '/' : '/onboarding'} />
}
