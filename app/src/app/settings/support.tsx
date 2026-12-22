import { router, useFocusEffect } from 'expo-router'
import { ChevronLeft, Send } from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, type ScrollViewInstance, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Bunny } from '@/components/Bunny'
import { Header, KeyboardSafe } from '@/components/ui'
import { errorText } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { dialog } from '@/lib/dialog'
import { locale, t } from '@/lib/i18n'
import { loadMessages, markSeen, sendMessage, useSupport } from '@/lib/support'
import { cn } from '@/lib/utils'
import { useThemeColors } from '@/theme/colors'

const POLL_MS = 6000

/** Chat with the team: own messages on the right, replies on the left, reloaded while open. */
export default function SupportChat() {
  const insets = useSafeAreaInsets()
  const c = useThemeColors()
  const { claims } = useAuth()
  const messages = useSupport((s) => s.messages)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const scroll = useRef<ScrollViewInstance>(null)

  useFocusEffect(
    useCallback(() => {
      void loadMessages()
      const timer = setInterval(loadMessages, POLL_MS)
      return () => clearInterval(timer)
    }, []),
  )
  useEffect(markSeen, [messages])

  const send = async () => {
    setSending(true)
    try {
      await sendMessage(text.trim(), claims?.email)
      setText('')
    } catch (e) {
      dialog(t('Nachricht ist nicht angekommen'), errorText(e))
    }
    setSending(false)
  }

  return (
    <KeyboardSafe className="bg-ground">
      <View className="border-b border-line px-4 pb-2" style={{ paddingTop: insets.top + 4 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('Zurück')} hitSlop={8} className="h-11 flex-row items-center self-start">
          <ChevronLeft size={26} color={c.primary} />
          <Text className="text-[17px] text-primary">{t('Zurück')}</Text>
        </Pressable>
        <Header title={t('Schreib uns')} />
        <Text className="text-[13px] text-ink-2">{t('Hier antworten Menschen. Wir sehen deinen Namen und deine E-Mail-Adresse.')}</Text>
      </View>
      <ScrollView ref={scroll} className="flex-1" contentContainerClassName="gap-3 px-4 py-3" onContentSizeChange={() => scroll.current?.scrollToEnd()} keyboardShouldPersistTaps="handled">
        <Bubble fromTeam text={t('Hallo! Wobei können wir helfen? Erzähl uns gern auch, was dir fehlt oder was dich stört.')} />
        {messages.map((m) => (
          <Bubble key={m.id} {...m} />
        ))}
        {messages.length ? null : (
          <View className="items-center pt-6">
            <Bunny pose="happy" size={120} />
          </View>
        )}
      </ScrollView>
      <View className="flex-row items-end gap-2 border-t border-line bg-surface px-3 pt-2" style={{ paddingBottom: insets.bottom + 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('Nachricht schreiben …')}
          placeholderTextColor={c.ink3}
          accessibilityLabel={t('Nachricht')}
          multiline
          maxLength={3900}
          className="max-h-32 min-h-[44px] flex-1 rounded-[22px] bg-surface-2 px-4 py-3 text-[16px] text-ink"
        />
        <Pressable
          onPress={send}
          disabled={!text.trim() || sending}
          accessibilityRole="button"
          accessibilityLabel={t('Senden')}
          className={cn('size-11 items-center justify-center rounded-full bg-primary active:opacity-70', !text.trim() && 'opacity-50')}
        >
          {sending ? <ActivityIndicator color={c.onPrimary} /> : <Send size={20} color={c.onPrimary} />}
        </Pressable>
      </View>
    </KeyboardSafe>
  )
}

function Bubble({ text, fromTeam, at }: { text: string; fromTeam: boolean; at?: number }) {
  const time = at ? new Date(at).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) : null
  const caption = [fromTeam && 'Bunny Basket Team', time].filter(Boolean).join(' · ')
  return (
    <View className={cn('max-w-[85%] gap-1', fromTeam ? 'items-start self-start' : 'items-end self-end')}>
      <View className={cn('rounded-2xl px-4 py-2', fromTeam ? 'rounded-bl-md bg-surface' : 'rounded-br-md bg-primary')}>
        <Text selectable className={cn('text-[16px] leading-[22px]', fromTeam ? 'text-ink' : 'text-on-primary')}>
          {text}
        </Text>
      </View>
      <Text className="px-1 text-[12px] text-ink-2">{caption}</Text>
    </View>
  )
}
