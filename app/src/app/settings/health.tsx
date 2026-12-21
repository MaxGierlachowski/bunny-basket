import { Linking, Platform, Switch, Text } from 'react-native'
import { Bunny } from '@/components/Bunny'
import { Button, Group, ListRow, Page } from '@/components/ui'
import { connectHealth, healthName } from '@/lib/health'
import { useSettings } from '@/store/settings'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

export default function HealthSettings() {
  const c = useThemeColors()
  const health = useSettings((s) => s.health)
  const set = useSettings((s) => s.set)
  const toggle = async (on: boolean) => set({ health: on && (await connectHealth()) })
  return (
    <Page title={healthName}>
      <Bunny pose="happy" size={110} />
      <Text className="px-1 text-[15px] text-ink-2">
        {t('Was du loggst, landet als Mahlzeit mit Kalorien und Makros in {health}. Aktive Kalorien von deiner Uhr zeigen wir auf Heute an. Getränke bleiben bei Bunny Sip.', { health: healthName })}
      </Text>
      <Group>
        <ListRow title={t('Mahlzeiten eintragen')} sub={t('Kalorien, Eiweiß, Kohlenhydrate, Fett')} right={<Switch value={health} onValueChange={toggle} trackColor={{ true: c.primary }} />} />
      </Group>
      {Platform.OS === 'android' ? <Button label={t('Health Connect öffnen')} variant="soft" onPress={() => Linking.openURL('healthconnect://home').catch(() => Linking.openSettings())} /> : null}
    </Page>
  )
}
