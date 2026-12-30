import { useState } from 'react'
import { Text } from 'react-native'
import { copyText, TokenSection } from '@/components/TokenSection'
import { Card, Group, ListRow, Page } from '@/components/ui'
import { API_URL } from '@/lib/config'
import { t } from '@/lib/i18n'

const LIST_URL = `${API_URL}/api/v1/list`
const EXAMPLE = '{ "items": [{ "name": "Milch", "note": "2 Liter" }, { "name": "Brot", "done": true }, { "name": "Senf", "deleted": true }] }'

/** Personal API token for scripts, e.g. to sync the shopping list with Bring or Google Keep. */
export default function ApiSettings() {
  const [message, setMessage] = useState('')

  return (
    <Page title="API">
      <Text className="px-1 text-[15px] text-ink-2">
        {t('Damit können eigene Skripte eure Einkaufsliste lesen und schreiben, zum Beispiel ein Abgleich mit Bring oder Google Keep. Der Token gehört zu deinem Konto.')}
      </Text>
      <Group>
        <ListRow title={t('Einkaufsliste')} sub={LIST_URL} value={t('Kopieren')} onPress={() => copyText(LIST_URL, 'URL', setMessage)} />
      </Group>

      <TokenSection
        path="/api/token"
        onLabel={t('API einschalten')}
        offLabel={t('API ausschalten')}
        offTitle={t('API ausschalten?')}
        offBody={t('Der Token wird gelöscht, Skripte haben keinen Zugriff mehr.')}
        shownOnce={t('Wird nur jetzt angezeigt. Kopier ihn in dein Skript.')}
        onMessage={setMessage}
      />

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
