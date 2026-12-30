import { useState } from 'react'
import { Text } from 'react-native'
import { copyText, TokenSection } from '@/components/TokenSection'
import { Card, Group, ListRow, Page } from '@/components/ui'
import { API_URL } from '@/lib/config'
import { t } from '@/lib/i18n'

const MCP_URL = `${API_URL}/mcp`

/** Connect Claude or another AI agent over MCP: sign in with the account, or use an MCP token. */
export default function McpSettings() {
  const [message, setMessage] = useState('')
  const steps = [
    t('In deinem Agenten einen eigenen Konnektor hinzufügen, in Claude unter Einstellungen › Konnektoren.'),
    t('Die Adresse oben einfügen.'),
    t('Mit deinem Bunny-Basket-Konto anmelden und den Zugriff erlauben.'),
  ]

  return (
    <Page title={t('KI-Agenten (MCP)')}>
      <Text className="px-1 text-[15px] text-ink-2">
        {t('Verbinde Claude oder einen anderen KI-Agenten mit Bunny Basket. Ein verbundener Agent kann eure Rezepte, den Wochenplan und die Einkaufsliste sowie dein Tagebuch, dein Profil und deine Ziele lesen und ändern.')}
      </Text>
      <Group>
        <ListRow title={t('MCP-Adresse')} sub={MCP_URL} value={t('Kopieren')} onPress={() => copyText(MCP_URL, 'URL', setMessage)} />
      </Group>

      <Card className="gap-2">
        <Text className="text-[17px] font-bold text-ink">{t('Mit Anmeldung verbinden')}</Text>
        {steps.map((step, i) => (
          <Text key={step} className="text-[13px] text-ink-2">
            {i + 1}. {step}
          </Text>
        ))}
        <Text className="text-[13px] text-ink-2">{t('Trennen kannst du die Verbindung im Agenten.')}</Text>
      </Card>

      <Text className="px-1 pt-2 text-[13px] font-semibold text-ink-2">{t('ODER MIT TOKEN')}</Text>
      <Text className="px-1 text-[13px] text-ink-2">
        {t('Für Agenten ohne Anmeldung, zum Beispiel Claude Code. Der Token gilt nur für MCP, nicht für die API.')}
      </Text>
      <TokenSection
        path="/api/mcp-token"
        onLabel={t('MCP-Token erzeugen')}
        offLabel={t('MCP-Token ausschalten')}
        offTitle={t('MCP-Token ausschalten?')}
        offBody={t('Der Token wird gelöscht, Agenten mit diesem Token haben keinen Zugriff mehr.')}
        shownOnce={t('Wird nur jetzt angezeigt. Trag ihn in deinem Agenten als Header ein: Authorization: Bearer <Token>')}
        onMessage={setMessage}
      />
      {message ? <Text className="px-1 text-center text-[15px] text-ink-2">{message}</Text> : null}
    </Page>
  )
}
