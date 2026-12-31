import '../global.css'

import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold'
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold'
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { Uniwind } from 'uniwind'
import { ConsentSheet } from '@/components/ConsentSheet'
import { DialogHost } from '@/components/DialogHost'
import { useAccountAi } from '@/lib/account'
import { AuthProvider, useAuth } from '@/lib/auth'
import { useReminders } from '@/lib/reminders'
import { useSupportReplies } from '@/lib/support'
import { useTracking } from '@/lib/tracking'
import { useUpdates } from '@/lib/updates'
import { usePref } from '@/store/prefs'
import { useSettings } from '@/store/settings'
import { useThemeColors } from '@/theme/colors'

SplashScreen.preventAutoHideAsync().catch(() => undefined)

const sheet = (detents: number[] = [0.6, 1]) => ({ presentation: 'formSheet' as const, sheetAllowedDetents: detents, sheetGrabberVisible: true, sheetCornerRadius: 28 })

function Navigation() {
  const { ready, signedIn, demo } = useAuth()
  const onboarded = useSettings((s) => s.onboarded)
  const appearance = usePref('appearance')
  const colors = useThemeColors()
  useReminders(signedIn && onboarded)
  useSupportReplies(signedIn && onboarded && !demo)
  useAccountAi(signedIn && onboarded && !demo)
  useTracking()
  useUpdates(signedIn && onboarded)

  useEffect(() => {
    Uniwind.setTheme(appearance)
  }, [appearance])

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined)
  }, [ready])

  if (!ready) return null

  // Without redirectTo the router falls back to the open route with the shortest name (callback, demo).
  const start = !signedIn ? 'welcome' : onboarded ? '(tabs)' : 'onboarding'

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}>
        <Stack.Protected guard={!signedIn} redirectTo={start}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !onboarded} redirectTo={start}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && onboarded} redirectTo={start}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add" options={sheet([0.62])} />
          <Stack.Screen name="log/index" options={sheet([0.92])} />
          <Stack.Screen name="log/food" options={sheet([0.7, 0.92])} />
          <Stack.Screen name="log/recipe" options={sheet([0.7, 0.92])} />
          <Stack.Screen name="log/quick" options={sheet([0.7])} />
          <Stack.Screen name="estimate" options={sheet([0.92])} />
          <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="buddy" options={sheet([0.95])} />
          <Stack.Screen name="plan/pick" options={sheet([0.92])} />
          <Stack.Screen name="plan/when" options={sheet([0.75])} />
          <Stack.Screen name="plan/to-list" options={sheet([0.8])} />
          <Stack.Screen name="list/item" options={sheet([0.6])} />
          <Stack.Screen name="list/done" options={sheet([0.55])} />
          <Stack.Screen name="recipe/[id]" />
          <Stack.Screen name="recipe/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="recipe/import" options={sheet([0.92])} />
          <Stack.Screen name="recipe/chefkoch" />
          <Stack.Screen name="food/new" options={sheet([0.92])} />
          <Stack.Screen name="cook/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="cook/done" options={sheet([0.7])} />
          <Stack.Screen name="meal/edit" options={{ presentation: 'modal' }} />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/goal" options={sheet([0.92])} />
          <Stack.Screen name="settings/household" />
          <Stack.Screen name="settings/ai" />
          <Stack.Screen name="settings/health" />
          <Stack.Screen name="settings/store" />
          <Stack.Screen name="settings/api" />
          <Stack.Screen name="settings/support" />
          <Stack.Screen name="settings/feedback" options={sheet([0.75, 0.95])} />
          <Stack.Screen name="goal-reached" options={sheet([0.55])} />
        </Stack.Protected>
        <Stack.Screen name="callback" options={{ animation: 'none' }} />
        <Stack.Screen name="demo" options={{ animation: 'none' }} />
      </Stack>
      <DialogHost />
      <ConsentSheet />
    </>
  )
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ Nunito_700Bold, Nunito_800ExtraBold })
  const colors = useThemeColors()
  if (!loaded && !error) return null
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.ground }}>
      <AuthProvider>
        <Navigation />
      </AuthProvider>
    </GestureHandlerRootView>
  )
}
