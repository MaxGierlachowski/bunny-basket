import * as Application from 'expo-application'
import { router } from 'expo-router'
import { useState } from 'react'
import { Platform, Text } from 'react-native'
import { Button, EmptyState, Segmented, Sheet, SheetHeader, TextField } from '@/components/ui'
import { errorText } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { dialog } from '@/lib/dialog'
import { t } from '@/lib/i18n'
import { sendMessage } from '@/lib/support'

/** The team reads these, so they stay German in every language. */
type Kind = 'Idee' | 'Problem' | 'Lob'

/** Lands in the support chat, with the kind and the app version in front. */
export default function Feedback() {
  const { claims } = useAuth()
  const [kind, setKind] = useState<Kind>('Idee')
  const [text, setText] = useState('')
  const [state, setState] = useState<'writing' | 'sending' | 'sent'>('writing')

  const send = async () => {
    setState('sending')
    try {
      await sendMessage(`[Feedback · ${kind} · ${Platform.OS} ${Application.nativeApplicationVersion}]\n${text.trim()}`, claims?.email)
      setState('sent')
    } catch (e) {
      dialog(t('Nachricht ist nicht angekommen'), errorText(e))
      setState('writing')
    }
  }

  if (state === 'sent')
    return (
      <Sheet>
        <EmptyState pose="celebrating" title={t('Danke dir!')} text={t('Unsere Antwort findest du unter Einstellungen, Schreib uns.')} action={{ label: t('Fertig'), onPress: router.back }} />
      </Sheet>
    )

  return (
    <Sheet>
      <SheetHeader title={t('Feedback geben')} left={{ label: t('Abbrechen'), onPress: router.back }} />
      <Segmented<Kind>
        options={[
          { value: 'Idee', label: t('Idee') },
          { value: 'Problem', label: t('Problem') },
          { value: 'Lob', label: t('Lob') },
        ]}
        value={kind}
        onChange={setKind}
      />
      <TextField label={t('Deine Nachricht')} value={text} onChangeText={setText} placeholder={t('Erzähl uns, was dir auffällt …')} multiline maxLength={3900} textAlignVertical="top" style={{ minHeight: 140 }} />
      <Text className="px-1 text-[13px] text-ink-2">{t('Wir senden Name, E-Mail-Adresse und App-Version mit, damit wir antworten können.')}</Text>
      <Button label={t('Senden')} onPress={send} disabled={!text.trim()} loading={state === 'sending'} />
    </Sheet>
  )
}
