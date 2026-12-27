import { useUpdateProgress } from '@mxgi/app-kit/native'
import { X } from 'lucide-react-native'
import { Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { t } from '@/lib/i18n'
import { updater } from '@/lib/updates'
import { Button, IconButton } from './ui'

/** Height of Android's bottom navigation above the system inset. */
const TAB_BAR = 80
const HEIGHT = 64

/** Room the tabs leave for the banner, so it covers neither the QuickBar nor the end of a list. */
export const useUpdateBannerSpace = () => (useUpdateProgress(updater) ? HEIGHT + 12 : 0)

/** Above the tab bar from the accepted update to its installation. Only Google Play reports progress (docs/updates.md). */
export function UpdateBanner() {
  const insets = useSafeAreaInsets()
  const progress = useUpdateProgress(updater)
  if (!progress) return null
  const { phase, percent } = progress
  const failed = phase === 'failed'
  const title = { downloading: t('Update wird geladen'), ready: t('Update bereit'), installing: t('Update wird installiert'), failed: t('Update fehlgeschlagen') }[phase]
  return (
    <View
      className="absolute inset-x-4 flex-row items-center gap-3 rounded-card border border-line bg-surface px-4"
      style={{ bottom: TAB_BAR + insets.bottom + 8, height: HEIGHT, boxShadow: '0 4px 20px rgba(28,38,32,0.12)' }}
    >
      <View className="flex-1 gap-2">
        <View className="flex-row justify-between gap-2">
          <Text accessibilityLiveRegion="polite" className="flex-1 text-[15px] font-semibold text-ink" numberOfLines={1}>
            {title}
          </Text>
          {phase === 'downloading' && percent !== null ? <Text className="text-[15px] text-ink-2">{percent} %</Text> : null}
        </View>
        {phase === 'downloading' ? (
          <View accessible accessibilityRole="progressbar" accessibilityLabel={title} accessibilityValue={{ min: 0, max: 100, now: percent ?? 0 }} className="h-1 overflow-hidden rounded-full bg-surface-2">
            <View className="h-full bg-primary" style={{ width: `${percent ?? 0}%` }} />
          </View>
        ) : null}
      </View>
      {phase === 'ready' || failed ? <Button small label={failed ? t('Erneut') : t('Installieren')} onPress={() => void updater.proceed()} /> : null}
      {failed ? <IconButton icon={X} label={t('Schließen')} onPress={updater.close} /> : null}
    </View>
  )
}
