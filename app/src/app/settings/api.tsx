import * as Clipboard from 'expo-clipboard'
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Text } from 'react-native'
import { Button, Card, Group, ListRow, Page } from '@/components/ui'
import { api, errorText } from '@/lib/api'
import { API_URL } from '@/lib/config'
import { dialog } from '@/lib/dialog'
import { locale, t } from '@/lib/i18n'

type TokenInfo = { hint: string; createdAt: string; lastUsedAt: string | null }

const LIST_URL = `${API_URL}/api/v1/list`
const EXAMPLE = '{ "items": [{ "name": "Milch", "note": "2 Liter" }, { "name": "Brot", "done": true }, { "name": "Senf", "deleted": true }] }'
const when = (iso: string) => new Date(iso).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })

/** Personal API token for scripts, e.g. to sync the shopping list with Bring or Google Keep. */
export default function ApiSettings() {
  const [info, setInfo] = useState<TokenInfo | null>(null)
  const [fresh, setFresh] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(() => {
    api<{ token: TokenInfo | null }>('/api/token').then((r) => setInfo(r.token), (e) => setMessage(errorText(e)))
  }, [])
  useFocusEffect(load)

  const copy = async (text: string, what: string) => {
    await Clipboard.setStringAsync(text)
    setMessage(`${what} kopiert`)
  }

  const create = async () => {
    setBusy(true)
    setMessage('')
    try {
      const { token, ...rest } = await api<TokenInfo & { token: string }>('/api/token', { method: 'POST' })
      setInfo(rest)
      setFresh(token)
    } catch (e) {
      setMessage(errorText(e))
    }
    setBusy(false)
  }

  const renew = () =>
    dialog(t('Neuen Token erzeugen?'), t('Der alte Token hört sofort auf zu funktionieren.'), [
      { text: t('Abbrechen'), style: 'cancel' },
      { text: t('Erzeugen'), onPress: create },
    ])

  const turnOff = () =>
    dialog(t('API ausschalten?'), t('Der Token wird gelöscht, Skripte haben keinen Zugriff mehr.'), [
      { text: t('Abbrechen'), style: 'cancel' },
      {
        text: t('Ausschalten'),
        style: 'destructive',
        onPress: async () => {
          await api('/api/token', { method: 'DELETE' }).catch((e) => setMessage(errorText(e)))
          setInfo(null)
          setFresh(null)
        },
      },
    ])

  return (
    <Page title="API">
      <Text className="px-1 text-[15px] text-ink-2">
        {t('Damit können eigene Skripte eure Einkaufsliste lesen und schreiben, zum Beispiel ein Abgleich mit Bring oder Google Keep. Der Token gehört zu deinem Konto.')}
      </Text>
      <Group>
        <ListRow title={t('Einkaufsliste')} sub={LIST_URL} value={t('Kopieren')} onPress={() => copy(LIST_URL, 'URL')} />
      </Group>

      {fresh ? (
        <Card className="gap-3">
          <Text className="text-[17px] font-bold text-ink">{t('Dein Token')}</Text>
          <Text selectable className="font-mono text-[14px] text-ink">
            {fresh}
          </Text>
          <Text className="text-[13px] text-ink-2">{t('Wird nur jetzt angezeigt. Kopier ihn in dein Skript.')}</Text>
          <Button label={t('Token kopieren')} onPress={() => copy(fresh, 'Token')} />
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
          <Button label={t('API ausschalten')} variant="plain" onPress={turnOff} />
        </>
      ) : (
        <Button label={t('API einschalten')} onPress={create} loading={busy} />
      )}

      <Card className="gap-2">
        <Text className="text-[17px] font-bold text-ink">{t('So funktioniert es')}</Text>
        <Text className="text-[13px] text-ink-2">Header: Authorization: Bearer {'<Token>'}</Text>
        <Text className="text-[13px] text-ink-2">{t('GET liest die Liste. POST schreibt, Einträge werden über den Namen gefunden:')}</Text>
        <Text selectable className="font-mono text-[12px] text-ink">
          {EXAMPLE}
        </Text>
      </Card>
      {message ? <Text className="px-1 text-center text-[15px] text-ink-2">{message}</Text> : null}
    </Page>
  )
}
