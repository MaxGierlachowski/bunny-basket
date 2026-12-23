import { Mail } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bunny } from '@/components/Bunny'
import { Button } from '@/components/ui'
import { track } from '@/lib/analytics'
import { useAuth } from '@/lib/auth'
import { startDemo } from '@/lib/demo'
import { t } from '@/lib/i18n'

/** Konto · Start: register or sign in. Both open the Bunny Basket login page (Logto) in the browser. */
export default function Welcome() {
  const { signIn } = useAuth()
  const insets = useSafeAreaInsets()
  const [error, setError] = useState('')

  const open = (screen: 'register' | 'signIn') => {
    setError('')
    track('sign_in_started', { screen: screen === 'register' ? 'register' : 'sign_in' })
    signIn(screen).then(
      () => track(screen === 'register' ? 'signed_up' : 'signed_in'),
      () => setError(t('Die Anmeldung wurde abgebrochen. Versuch es nochmal.')),
    )
  }

  return (
    <View className="flex-1 bg-ground px-4" style={{ paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }}>
      <View className="flex-1 items-center gap-4">
        <Bunny pose="basket" size={208} />
        <Text className="mt-4 font-rounded text-[34px] text-ink">Bunny Basket</Text>
        <Text className="text-center text-[17px] leading-6 text-ink-2">{t('Planen, kochen, einkaufen und tracken.\nZu zweit, in einer App.')}</Text>
      </View>
      <View className="gap-3">
        <Button label={t('Mit E Mail registrieren')} icon={Mail} onPress={() => open('register')} />
        <Pressable onPress={() => open('signIn')} accessibilityRole="button" className="h-11 items-center justify-center">
          <Text className="text-[15px] text-ink-2">
            {t('Schon ein Konto?')} <Text className="font-bold text-primary">{t('Anmelden')}</Text>
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            track('demo_started')
            startDemo()
          }}
          accessibilityRole="button"
          className="h-11 items-center justify-center"
        >
          <Text className="text-[15px] font-bold text-primary">{t('Ohne Konto ansehen (Demo)')}</Text>
        </Pressable>
        {error ? <Text className="text-center text-[15px] text-danger">{error}</Text> : null}
        <Text className="text-center text-[11px] text-ink-3">{t('Mit dem Fortfahren stimmst du den Nutzungsbedingungen und der Datenschutzerklärung zu.')}</Text>
      </View>
    </View>
  )
}
