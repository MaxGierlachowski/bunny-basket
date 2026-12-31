import { AlertCircle } from 'lucide-react-native'
import { ActivityIndicator, Text, View } from 'react-native'
import type { BuddyActivity, BuddyMessage } from '@shared/buddy.ts'
import { Markdown } from '../Markdown'
import { Button } from '../ui'
import { Part } from './Parts'
import { retry } from '@/lib/buddyChat'
import { longDate } from '@/lib/days'
import { t } from '@/lib/i18n'
import { useThemeColors } from '@/theme/colors'

const ACTIVITY: Record<BuddyActivity, string> = {
  thinking: 'Buddy denkt …',
  search: 'Buddy sucht im Web …',
  read: 'Buddy liest eine Seite …',
  tools: 'Buddy schaut in die App …',
}

/** The local day a message was written, for the separators. */
export const dayOf = (m: BuddyMessage) => {
  const d = new Date(m.createdAt)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function DaySeparator({ day }: { day: string }) {
  return (
    <View className="flex-row items-center gap-3 py-2">
      <View className="h-px flex-1 bg-line" />
      <Text className="text-[13px] font-semibold text-ink-3">{longDate(day)}</Text>
      <View className="h-px flex-1 bg-line" />
    </View>
  )
}

export function Message({ message }: { message: BuddyMessage }) {
  const c = useThemeColors()
  if (message.role === 'user')
    return (
      <View className="items-end">
        <View className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2">
          <Text className="text-[16px] text-on-primary" selectable>{message.text}</Text>
        </View>
      </View>
    )

  const busy = message.status === 'running' || message.status === 'queued'
  const broken = message.status === 'failed' || message.status === 'stopped'
  return (
    <View className="items-start gap-2">
      {message.text ? (
        <View className="max-w-[90%] rounded-2xl rounded-bl-md bg-surface px-4 py-2">
          <Markdown text={message.text} className="text-[16px] leading-[22px] text-ink" />
        </View>
      ) : null}
      {message.parts.map((part, i) => (
        <View key={'id' in part ? part.id : `${part.type}-${i}`} className="w-full max-w-[95%]">
          <Part part={part} />
        </View>
      ))}
      {busy ? (
        <View accessibilityLiveRegion="polite" className="flex-row items-center gap-2">
          <ActivityIndicator color={c.primary} />
          <Text className="text-[15px] text-ink-2">{message.status === 'queued' ? t('Wartet auf die Antwort davor …') : t(ACTIVITY[message.activity ?? 'thinking'])}</Text>
        </View>
      ) : null}
      {broken ? (
        <View className="flex-row items-center gap-2">
          <AlertCircle size={18} color={c.danger} />
          <Text className="text-[14px] text-ink-2">{message.status === 'stopped' ? t('Gestoppt.') : t('Die Antwort wurde unterbrochen.')}</Text>
          <Button small variant="soft" label={t('Nochmal')} onPress={() => void retry(message.id)} />
        </View>
      ) : null}
    </View>
  )
}
