import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio'
import { router } from 'expo-router'
import { Mic, Send, Square } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, type ScrollViewInstance, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { create } from 'zustand'
import type { BuddyResponse, BuddyWidget, ChatMessage } from '@shared/buddy.ts'
import { Bunny } from '@/components/Bunny'
import { Markdown } from '@/components/Markdown'
import { BuddyWidgetCard, widgetKey } from '@/components/BuddyWidget'
import { NoKey } from '@/components/NoKey'
import { Chip, KeyboardSafe, SheetHeader } from '@/components/ui'
import { track } from '@/lib/analytics'
import { api, errorText } from '@/lib/api'
import { today } from '@/lib/days'
import { fileBase64 } from '@/lib/media'
import { syncNow } from '@/lib/sync'
import { useThemeColors } from '@/theme/colors'
import { aiSettings, useSettings } from '@/store/settings'
import { lang, t } from '@/lib/i18n'

type Turn = ChatMessage & { widgets?: BuddyWidget[] }

/** The conversation lives as long as the app is open. */
const useChat = create<{ turns: Turn[] }>(() => ({ turns: [] }))

const IDEAS = [t('Was koche ich heute?'), t('Plan mir die Woche'), t('Ich hatte ein Käsebrot'), t('Was fehlt mir noch an Eiweiß?')]

export default function Buddy() {
  const connected = useSettings((s) => s.ai.connected)
  const turns = useChat((s) => s.turns)
  const c = useThemeColors()
  const insets = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<'denkt' | 'hört' | null>(null)
  const [recording, setRecording] = useState(false)
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY)
  const scroll = useRef<ScrollViewInstance>(null)

  if (!connected) return <NoKey what="Buddy" />

  const send = async (message: string) => {
    const content = message.trim()
    const ai = await aiSettings()
    if (!content || !ai || busy) return
    setText('')
    const history: Turn[] = [...useChat.getState().turns, { role: 'user', content }]
    useChat.setState({ turns: history })
    setBusy('denkt')
    track('buddy_message_sent')
    try {
      await syncNow() // Buddy reads recipes, plan and list on the server.
      const messages = history.slice(-20).map(({ role, content }) => ({ role, content }))
      const res = await api<BuddyResponse>('/api/ai/buddy', { method: 'POST', body: { ai, messages, today: today(), lang }, timeoutMs: 120_000 })
      useChat.setState({ turns: [...history, { role: 'assistant', content: res.reply, widgets: res.widgets }] })
    } catch (e) {
      useChat.setState({ turns: [...history, { role: 'assistant', content: errorText(e) }] })
    }
    setBusy(null)
  }

  const toggleVoice = async () => {
    if (recording) {
      setRecording(false)
      await recorder.stop()
      const ai = await aiSettings()
      if (!recorder.uri || !ai) return
      setBusy('hört')
      try {
        const audio = await fileBase64(recorder.uri)
        const { text: heard } = await api<{ text: string }>('/api/ai/transcribe', { method: 'POST', body: { ai, audio, mime: 'audio/m4a', lang }, timeoutMs: 60_000 })
        setBusy(null)
        send(heard)
      } catch (e) {
        setBusy(null)
        setText(errorText(e))
      }
      return
    }
    if (!(await requestRecordingPermissionsAsync()).granted) return
    await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true })
    await recorder.prepareToRecordAsync()
    recorder.record()
    setRecording(true)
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
        {busy ? (
          <View className="flex-row items-center gap-2">
            <ActivityIndicator color={c.primary} />
            <Text className="text-[15px] text-ink-2">Buddy {busy} …</Text>
          </View>
        ) : null}
      </ScrollView>
      <View className="flex-row items-end gap-2 border-t border-line bg-surface px-3 pt-2" style={{ paddingBottom: insets.bottom + 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={recording ? t('Ich höre zu …') : t('Frag Buddy …')}
          placeholderTextColor={c.ink3}
          multiline
          className="max-h-32 min-h-[44px] flex-1 rounded-[22px] bg-surface-2 px-4 py-3 text-[16px] text-ink"
        />
        <Pressable
          onPress={text.trim() ? () => send(text) : toggleVoice}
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
