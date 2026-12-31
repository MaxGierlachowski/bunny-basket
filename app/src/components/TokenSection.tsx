import * as Clipboard from 'expo-clipboard'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Text } from 'react-native'
import { Button, Card, Group, ListRow } from '@/components/ui'
import { api, errorText } from '@/lib/api'
import { dialog } from '@/lib/dialog'
import { locale, t } from '@/lib/i18n'

type TokenInfo = { hint: string; createdAt: string; lastUsedAt: string | null }

const when = (iso: string) => new Date(iso).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })

export async function copyText(text: string, what: string, done: (message: string) => void) {
  await Clipboard.setStringAsync(text)
  done(`${what} ${t('kopiert')}`)
}

/** A personal token kept by the server (only its hash): create, show once, copy, renew and turn off. */
export function TokenSection(props: {
  path: string
  onLabel: string
  offLabel: string
  offTitle: string
  offBody: string
  shownOnce: string
  onMessage: (message: string) => void
}) {
  const { path, onMessage } = props
  const [info, setInfo] = useState<TokenInfo | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    api<{ token: TokenInfo | null }>(path).then((r) => setInfo(r.token), (e) => onMessage(errorText(e)))
  }, [path, onMessage])
  useFocusEffect(load)

  const create = async () => {
    setBusy(true)
    onMessage('')
    try {
      const { token, ...rest } = await api<TokenInfo & { token: string }>(path, { method: 'POST' })
      setInfo(rest)
      setFresh(token)
    } catch (e) {
      onMessage(errorText(e))
    }
    setBusy(false)
  }

  const renew = () =>
    dialog(t('Neuen Token erzeugen?'), t('Der alte Token hört sofort auf zu funktionieren.'), [
      { text: t('Abbrechen'), style: 'cancel' },
      { text: t('Erzeugen'), onPress: create },
    ])

  const turnOff = () =>
    dialog(props.offTitle, props.offBody, [
      { text: t('Abbrechen'), style: 'cancel' },
      {
        text: t('Ausschalten'),
        style: 'destructive',
        onPress: async () => {
          try {
            await api(path, { method: 'DELETE' })
            setInfo(null)
            setFresh(null)
          } catch (e) {
            onMessage(errorText(e))
          }
        },
      },
    ])

  return (
    <>
      {fresh ? (
        <Card className="gap-3">
          <Text className="text-[17px] font-bold text-ink">{t('Dein Token')}</Text>
          <Text selectable className="font-mono text-[14px] text-ink">
            {fresh}
          </Text>
          <Text className="text-[13px] text-ink-2">{props.shownOnce}</Text>
          <Button label={t('Token kopieren')} onPress={() => copyText(fresh, 'Token', onMessage)} />
        </Card>
      ) : null}

      {info ? (
        <>
          <Group>
            <ListRow title="Token" value={info.hint} />
            <ListRow title={t('Erstellt')} value={when(info.createdAt)} />
            <ListRow title={t('Zuletzt benutzt')} value={info.lastUsedAt ? when(info.lastUsedAt) : t('Noch nie')} />
          </Group>
          <Button label={t('Neuen Token erzeugen')} variant="soft" onPress={renew} loading={busy} />
          <Button label={props.offLabel} variant="plain" onPress={turnOff} />
        </>
      ) : (
        <Button label={props.onLabel} onPress={create} loading={busy} />
      )}
    </>
  )
}
