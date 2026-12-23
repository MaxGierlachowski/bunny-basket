import { useSyncExternalStore } from 'react'
import { Linking, Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bunny } from '@/components/Bunny'
import { analyticsAvailable, useAnalytics } from '@/lib/analytics'
import { lang, t } from '@/lib/i18n'

const PRIVACY_URL = `https://maxgierlachowski.github.io/bunny-basket/privacy.html${lang === 'en' ? '#en' : ''}`

/** Asks once, on the first start, whether usage data may be sent. Both answers are equally easy; closing counts as no. */
export function ConsentSheet() {
  const insets = useSafeAreaInsets()
  const consent = useAnalytics((s) => s.consent)
  const setConsent = useAnalytics((s) => s.setConsent)
  const hydrated = useSyncExternalStore(useAnalytics.persist.onFinishHydration, useAnalytics.persist.hasHydrated, () => true)
  if (!analyticsAvailable || !hydrated || consent !== null) return null
  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => setConsent(false)} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-end bg-black/40 px-3" style={{ paddingBottom: insets.bottom + 12 }}>
        <View className="gap-3 rounded-card bg-surface p-4">
          <View className="items-center">
            <Bunny pose="happy" size={96} />
          </View>
          <Text accessibilityRole="header" className="px-1 text-[20px] font-bold text-ink">
            {t('Hilfst du uns, Bunny Basket besser zu machen?')}
          </Text>
          <Text className="px-1 text-[15px] leading-[21px] text-ink-2">
            {t(
              'Dürfen wir sehen, welche Seiten und Funktionen du nutzt? Die Daten laufen unter einer Zufallsnummer, liegen nur auf unserem eigenen Server und werden nie verkauft. Rezepte, Einkaufsliste, Essen, Kalorien, Namen und deine Mail sind nicht dabei.',
            )}
          </Text>
          <Text className="px-1 text-[15px] leading-[21px] text-ink-2">{t('Du kannst das jederzeit in den Einstellungen ändern.')}</Text>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL)} className="min-h-11 justify-center self-start px-1">
            <Text className="text-[15px] font-semibold text-primary">{t('Datenschutz')}</Text>
          </Pressable>
          <View className="flex-row gap-3">
            <Answer label={t('Nein, danke')} onPress={() => setConsent(false)} />
            <Answer label={t('Ja, gern')} onPress={() => setConsent(true)} />
          </View>
        </View>
      </View>
    </Modal>
  )
}

/** Same look for both answers, like the soft buttons in DialogHost. */
function Answer({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" className="min-h-[50px] flex-1 items-center justify-center rounded-button bg-primary-soft px-4 active:opacity-80">
      <Text className="text-center text-[17px] font-semibold text-primary">{label}</Text>
    </Pressable>
  )
}
