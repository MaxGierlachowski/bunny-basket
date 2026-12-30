import { router } from 'expo-router'
import { MicOff, Mic, Send, Square } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, ScrollView, type ScrollViewInstance, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create } from 'zustand'
import { canTranscribe, type BuddyResponse, type BuddyWidget, type ChatMessage } from '@shared/buddy.ts'
import { Bunny } from '@/components/Bunny'
import { Markdown } from '@/components/Markdown'
import { BuddyWidgetCard, widgetKey } from '@/components/BuddyWidget'
import { NoKey } from '@/components/NoKey'
import { Button, Chip, KeyboardSafe, SheetHeader } from '@/components/ui'
import { track } from '@/lib/analytics'
import { api, errorText } from '@/lib/api'
import { today } from '@/lib/days'
import { fileBase64 } from '@/lib/media'
import { syncNow } from '@/lib/sync'
import { useVoiceInput } from '@/lib/voice'
import { useThemeColors } from '@/theme/colors'
import { aiSettings, useSettings } from '@/store/settings'
import { lang, t } from '@/lib/i18n'

type Turn = ChatMessage & { widgets?: BuddyWidget[] }

/** Speech to text on the server with the person's own key. */
async function transcribe(uri: string) {
  const ai = await aiSettings()
  if (!ai) throw new Error('no key')
  const audio = await fileBase64(uri)
  const { text } = await api<{ text: string }>('/api/ai/transcribe', { method: 'POST', body: { ai, audio, mime: 'audio/m4a', lang }, timeoutMs: 60_000 })
  return text
}

/** 0:07 */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** The conversation lives as long as the app is open. */
const useChat = create<{ turns: Turn[] }>(() => ({ turns: [] }))

const IDEAS = [t('Was koche ich heute?'), t('Plan mir die Woche'), t('Ich hatte ein Käsebrot'), t('Was fehlt mir noch an Eiweiß?')]

export default function Buddy() {
  const ai = useSettings((s) => s.ai)
  const turns = useChat((s) => s.turns)
  const c = useThemeColors()
  const insets = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const scroll = useRef<ScrollViewInstance>(null)
  const voice = useVoiceInput({ canTranscribe: canTranscribe(ai), transcribe, onText: (heard) => send(heard) })
  const recording = voice.phase === 'recording'

  if (!ai.connected) return <NoKey what="Buddy" />

  const send = async (message: string) => {
    const content = message.trim()
    const ai = await aiSettings()
    if (!content || !ai || busy) return
    setText('')
    const history: Turn[] = [...useChat.getState().turns, { role: 'user', content }]
    useChat.setState({ turns: history })
    setBusy(true)
    track('buddy_message_sent')
    try {
      await syncNow() // Buddy reads recipes, plan and list on the server.
      const messages = history.slice(-20).map(({ role, content }) => ({ role, content }))
      const res = await api<BuddyResponse>('/api/ai/buddy', { method: 'POST', body: { ai, messages, today: today(), lang }, timeoutMs: 120_000 })
      useChat.setState({ turns: [...history, { role: 'assistant', content: res.reply, widgets: res.widgets }] })
    } catch (e) {
      useChat.setState({ turns: [...history, { role: 'assistant', content: errorText(e) }] })
    }
    setBusy(false)
  }

  return (
    <KeyboardSafe className="bg-ground">
      <View className="px-4 pt-2">
        <SheetHeader title="Buddy" left={{ label: t('Schließen'), onPress: router.back }} right={turns.length ? { label: t('Neu'), onPress: () => useChat.setState({ turns: [] }) } : undefined} />
      </View>
      <ScrollView ref={scroll} nestedScrollEnabled className="flex-1" contentContainerClassName="gap-3 px-4 py-3" onContentSizeChange={() => scroll.current?.scrollToEnd()} keyboardShouldPersistTaps="handled">
        {!turns.length ? (
          <View className="items-center gap-3 py-6">
            <Bunny pose="buddy" size={130} />
            <Text className="text-center text-[22px] font-bold text-ink">Hallo! Wobei helfe ich?</Text>
            <Text className="text-center text-[15px] text-ink-2">{t('Ich kenne eure Rezepte, den Plan, die Liste und was du heute gegessen hast. Ich ändere nur etwas, wenn du es bestätigst.')}</Text>
            <View className="flex-row flex-wrap justify-center gap-2 pt-2">
              {IDEAS.map((idea) => (
                <Chip key={idea} label={idea} onPress={() => send(idea)} />
              ))}
            </View>
          </View>
        ) : null}
        {turns.map((turn, i) => (
          <View key={i} className={turn.role === 'user' ? 'items-end' : 'items-start gap-2'}>
            <View className={turn.role === 'user' ? 'max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2' : 'max-w-[90%] rounded-2xl rounded-bl-md bg-surface px-4 py-2'}>
              {turn.role === 'user' ? <Text className="text-[16px] text-on-primary">{turn.content}</Text> : <Markdown text={turn.content} className="text-[16px] leading-[22px] text-ink" />}
            </View>
            {turn.widgets?.map((w, j) => (
              <View key={widgetKey(w, j)} className="w-full">
                <BuddyWidgetCard widget={w} />
              </View>
            ))}
          </View>
        ))}
        {busy || voice.phase === 'transcribing' ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator color={c.primary} />
            <Text className="text-[15px] text-ink-2">{busy ? t('Buddy denkt …') : t('Buddy hört …')}</Text>
          </View>
        ) : null}
        {voice.problem ? (
          <View accessibilityRole="alert" className="max-w-[90%] flex-row gap-3 self-start rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3">
            <MicOff size={20} color={c.danger} />
            <View className="flex-1 gap-2">
              <Text className="text-[15px] leading-[21px] text-ink">{voice.problem.message}</Text>
              {voice.problem.settings ? <Button small variant="soft" label={t('Einstellungen öffnen')} onPress={() => void Linking.openSettings()} className="self-start" /> : null}
            </View>
          </View>
        ) : null}
      </ScrollView>
      <View className="flex-row items-end gap-2 border-t border-line bg-surface px-3 pt-2" style={{ paddingBottom: insets.bottom + 8 }}>
        {recording ? (
          <View accessibilityLiveRegion="polite" className="min-h-[44px] flex-1 flex-row items-center gap-2 rounded-[22px] bg-surface-2 px-4">
            <View className="size-2.5 rounded-full bg-danger" />
            <Text className="flex-1 text-[16px] text-ink">{t('Ich höre zu …')}</Text>
            <Text className="text-[16px] tabular-nums text-ink-2">{clock(voice.seconds)}</Text>
          </View>
        ) : (
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('Frag Buddy …')}
            placeholderTextColor={c.ink3}
            multiline
            className="max-h-32 min-h-[44px] flex-1 rounded-[22px] bg-surface-2 px-4 py-3 text-[16px] text-ink"
          />
        )}
        <Pressable
          onPress={text.trim() ? () => send(text) : voice.toggle}
          disabled={voice.phase === 'transcribing'}
          accessibilityLabel={text.trim() ? t('Senden') : recording ? t('Aufnahme beenden') : t('Sprechen')}
          className="size-11 items-center justify-center rounded-full active:opacity-70"
          style={{ backgroundColor: recording ? c.danger : c.primary }}
        >
          {text.trim() ? <Send size={20} color={c.onPrimary} /> : recording ? <Square size={18} color={c.onPrimary} /> : <Mic size={20} color={c.onPrimary} />}
        </Pressable>
      </View>
    </KeyboardSafe>
  )
}
