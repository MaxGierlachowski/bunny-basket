import { router } from 'expo-router'
import { CirclePlus, ScanBarcode } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { useThemeColors } from '@/theme/colors'
import { Bunny } from './Bunny'
import { t } from '@/lib/i18n'

/** Floating bar above the tabs: Buddy, Hinzufügen and the scanner. While shopping it shows the progress instead. */
export function QuickBar({ progress }: { progress?: { done: number; total: number } }) {
  const c = useThemeColors()
  return (
    <View className="absolute inset-x-4 bottom-3 h-12 flex-row items-center rounded-full border border-line bg-surface" style={{ boxShadow: '0 4px 20px rgba(28,38,32,0.12)' }}>
      <Pressable onPress={() => router.push('/buddy')} accessibilityLabel={t('Buddy fragen')} className="w-16 items-center">
        <Bunny pose="buddy" size={36} />
      </Pressable>
      <View className="h-6 w-px bg-line" />
      {progress ? (
        <View className="flex-1 gap-1.5 px-4">
          <Text className="text-[13px] font-semibold text-ink">
            {t('Einkauf läuft · {done} von {total}', { done: progress.done, total: progress.total })}
          </Text>
          <View className="h-1 overflow-hidden rounded-full bg-surface-2">
            <View className="h-full bg-primary" style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }} />
          </View>
        </View>
      ) : (
        <Pressable onPress={() => router.push('/add')} accessibilityRole="button" className="h-full flex-1 flex-row items-center justify-center gap-2 active:opacity-70">
          <CirclePlus size={20} color={c.primary} />
          <Text className="text-[15px] font-semibold text-primary">{t('Hinzufügen')}</Text>
        </Pressable>
      )}
      <View className="h-6 w-px bg-line" />
      <Pressable onPress={() => router.push('/scan')} accessibilityLabel={t('Barcode scannen')} className="h-full w-16 items-center justify-center active:opacity-70">
        <ScanBarcode size={22} color={c.primary} />
      </Pressable>
    </View>
  )
}
