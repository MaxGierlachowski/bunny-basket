import { router, useFocusEffect } from 'expo-router'
import { ArrowDown, ChevronLeft, MicOff, Mic, MoreHorizontal, Send, Square, WifiOff } from 'lucide-react-native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, Linking, Pressable, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { canTranscribe, type BuddyMessage } from '@shared/buddy.ts'
import { Bunny } from '@/components/Bunny'
import { DaySeparator, Message, dayOf } from '@/components/buddy/Message'
import { NoKey } from '@/components/NoKey'
import { Button, Chip, KeyboardSafe } from '@/components/ui'
import { track } from '@/lib/analytics'
import { refreshAi, useConnection } from '@/lib/account'
import { api, errorText } from '@/lib/api'
import { clearHistory, isBusy, loadOlder, refresh, send, stop, useChat } from '@/lib/buddyChat'
import { dialog } from '@/lib/dialog'
import { lang, t } from '@/lib/i18n'
import { fileBase64 } from '@/lib/media'
import { useVoiceInput } from '@/lib/voice'
import { useThemeColors } from '@/theme/colors'

/** Speech to text on the server with the key stored for the account. */
async function transcribe(uri: string) {
  const audio = await fileBase64(uri)
  const { text } = await api<{ text: string }>('/api/ai/transcribe', { method: 'POST', body: { use: 'buddy', audio, mime: 'audio/m4a', lang }, timeoutMs: 60_000 })
  return text
}

/** 0:07 */
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const IDEAS = [t('Was koche ich heute?'), t('Plan mir die Woche'), t('Such ein Rezept für Kürbissuppe'), t('Ich hatte ein Käsebrot')]

/** While Buddy answers the chat is pulled every second, otherwise now and then for other phones. */
const POLL_BUSY = 1000
const POLL_IDLE = 15_000

function menu() {
  dialog('Buddy', undefined, [
    { text: t('KI-Einstellungen'), onPress: () => router.push('/settings/ai') },
    {
      text: t('Verlauf löschen'),
      style: 'destructive',
      onPress: () =>
        dialog(t('Ganzen Verlauf löschen?'), t('Alle Nachrichten mit Buddy werden auf allen Geräten gelöscht. Was Buddy eingetragen oder geplant hat, bleibt.'), [
          { text: t('Abbrechen'), style: 'cancel' },
          { text: t('Löschen'), style: 'destructive', onPress: () => void clearHistory() },
        ]),
    },
    { text: t('Abbrechen'), style: 'cancel' },
  ])
}

/** Buddy: one endless conversation, newest at the bottom. Opens from the cache, also offline (then only to read). */
export default function Buddy() {
  const ai = useConnection('buddy')
  const messages = useChat((s) => s.messages)
  const more = useChat((s) => s.more)
  const offline = useChat((s) => s.offline)
  const webSearch = useChat((s) => s.webSearch)
  const provider = useChat((s) => s.provider)
  const c = useThemeColors()
  const insets = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [away, setAway] = useState(false)
  const list = useRef<FlatList<BuddyMessage>>(null)
  const answering = messages.some(isBusy)
  const voice = useVoiceInput({ canTranscribe: !!ai && canTranscribe(ai), transcribe, onText: (heard) => void submit(heard) })
  const recording = voice.phase === 'recording'

  useEffect(() => void refreshAi().catch(() => undefined), [])
  useFocusEffect(
    useCallback(() => {
      void refresh()
      const timer = setInterval(() => void refresh(), answering ? POLL_BUSY : POLL_IDLE)
      return () => clearInterval(timer)
    }, [answering]),
  )

  const submit = async (message: string) => {
    const content = message.trim()
    if (!content || sending) return
    setSending(true)
    setText('')
    track('buddy_message_sent')
    try {
      await send(content)
      list.current?.scrollToOffset({ offset: 0, animated: true })
    } catch (e) {
      setText(content)
      dialog(t('Nachricht ist nicht angekommen'), errorText(e))
    }
    setSending(false)
  }

  if (!ai?.usable && !messages.length && !offline) return <NoKey what="Buddy" />
  const canSend = !!ai?.usable && !offline
  // Newest first: the list is inverted, so it starts at the bottom and older pages append at the top
  const data = [...messages].reverse()

  return (
    <KeyboardSafe className="bg-ground">
      <View className="flex-row items-center border-b border-line px-2 pb-1" style={{ paddingTop: insets.top + 4 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={t('Zurück')} hitSlop={8} className="h-11 flex-row items-center px-1">
          <ChevronLeft size={26} color={c.primary} />
          <Text className="text-[17px] text-primary">{t('Zurück')}</Text>
        </Pressable>
        <View className="flex-1 flex-row items-center justify-center gap-2">
          <Bunny pose="buddy" size={28} />
          <Text className="text-[17px] font-bold text-ink">Buddy</Text>
        </View>
        <Pressable onPress={menu} accessibilityRole="button" accessibilityLabel={t('Mehr')} hitSlop={8} className="size-11 items-center justify-center">
          <MoreHorizontal size={24} color={c.primary} />
        </Pressable>
      </View>
      {offline ? (
        <View accessibilityRole="alert" className="flex-row items-center gap-2 bg-surface-2 px-4 py-2">
          <WifiOff size={16} color={c.ink2} />
          <Text className="flex-1 text-[13px] text-ink-2">{t('Offline: du kannst den Verlauf lesen. Schreiben geht wieder mit Verbindung.')}</Text>
        </View>
      ) : null}
      <FlatList
        ref={list}
        inverted
        data={data}
        keyExtractor={(m) => m.id}
        className="flex-1"
        contentContainerClassName="gap-3 px-4 py-3"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onEndReached={() => void loadOlder()}
        onEndReachedThreshold={0.5}
        onScroll={(e) => setAway(e.nativeEvent.contentOffset.y > 600)}
        scrollEventThrottle={100}
        renderItem={({ item, index }) => (
          <View className="gap-3">
            {index === data.length - 1 || dayOf(data[index + 1]) !== dayOf(item) ? <DaySeparator day={dayOf(item)} /> : null}
            <Message message={item} />
          </View>
        )}
        ListEmptyComponent={
          // No transform here: the list turns this view upright itself, on Android differently than on iOS
          <View className="items-center gap-3 py-6">
            <Bunny pose="buddy" size={130} />
            <Text className="text-center text-[22px] font-bold text-ink">{t('Hallo! Wobei helfe ich?')}</Text>
            <Text className="text-center text-[15px] text-ink-2">
              {t('Ich kenne eure Rezepte, den Plan, die Liste und was du gegessen hast. Eintragen und Planen mache ich gleich, du kannst es rückgängig machen. Löschen und Ändern erst, wenn du bestätigst.')}
            </Text>
            {webSearch ? <Text className="text-center text-[13px] text-ink-3">{t('Im Web suche ich über deinen KI-Anbieter.')}</Text> : null}
            {!webSearch && provider === 'google' ? (
              <Text className="text-center text-[13px] text-ink-3">
                {t('Mit Google suche ich nicht im Web: Google verlangt, dass Suchergebnisse unverändert und mit Googles Suchvorschlägen gezeigt werden. Das kann ich im Chat nicht einhalten.')}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap justify-center gap-2 pt-2">
              {IDEAS.map((idea) => (
                <Chip key={idea} label={idea} onPress={() => void submit(idea)} />
              ))}
            </View>
          </View>
        }
        ListFooterComponent={more ? <Text className="py-2 text-center text-[13px] text-ink-3">{t('Ältere Nachrichten werden geladen …')}</Text> : undefined}
      />
      {away ? (
        <Pressable
          onPress={() => list.current?.scrollToOffset({ offset: 0, animated: true })}
          accessibilityRole="button"
          accessibilityLabel={t('Nach unten')}
          className="absolute right-4 size-11 items-center justify-center rounded-full border border-line bg-surface shadow-sm active:opacity-70"
          style={{ bottom: insets.bottom + 76 }}
        >
          <ArrowDown size={22} color={c.primary} />
        </Pressable>
      ) : null}
      {voice.problem ? (
        <View accessibilityRole="alert" className="mx-4 mb-2 flex-row gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <MicOff size={20} color={c.danger} />
          <View className="flex-1 gap-2">
            <Text className="text-[15px] leading-[21px] text-ink">{voice.problem.message}</Text>
            {voice.problem.settings ? <Button small variant="soft" label={t('Einstellungen öffnen')} onPress={() => void Linking.openSettings()} className="self-start" /> : null}
          </View>
        </View>
      ) : null}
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
            editable={canSend}
            placeholder={voice.phase === 'transcribing' ? t('Buddy hört …') : canSend ? t('Frag Buddy …') : offline ? t('Offline') : t('Buddy braucht einen KI-Schlüssel')}
            placeholderTextColor={c.ink3}
            multiline
            maxLength={4000}
            className="max-h-32 min-h-[44px] flex-1 rounded-[22px] bg-surface-2 px-4 py-3 text-[16px] text-ink"
          />
        )}
        {answering && !text.trim() && !recording ? (
          <Pressable onPress={() => void stop()} accessibilityLabel={t('Antwort stoppen')} className="size-11 items-center justify-center rounded-full active:opacity-70" style={{ backgroundColor: c.ink2 }}>
            <Square size={18} color={c.onPrimary} />
          </Pressable>
        ) : (
          <Pressable
            onPress={text.trim() ? () => void submit(text) : voice.toggle}
            disabled={!canSend || sending || voice.phase === 'transcribing'}
            accessibilityLabel={text.trim() ? t('Senden') : recording ? t('Aufnahme beenden') : t('Sprechen')}
            className="size-11 items-center justify-center rounded-full active:opacity-70 disabled:opacity-40"
            style={{ backgroundColor: recording ? c.danger : c.primary }}
          >
            {text.trim() ? <Send size={20} color={c.onPrimary} /> : recording ? <Square size={18} color={c.onPrimary} /> : <Mic size={20} color={c.onPrimary} />}
          </Pressable>
        )}
      </View>
    </KeyboardSafe>
  )
}
