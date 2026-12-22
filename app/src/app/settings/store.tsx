import { STORES, type StoreId } from '@shared/aisles.ts'
import { Text } from 'react-native'
import { Button, Group, ListRow, Page } from '@/components/ui'
import { Check } from 'lucide-react-native'
import { useApp, useHousehold } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

export default function StoreSettings() {
  const c = useThemeColors()
  const household = useHousehold()
  const put = useApp((s) => s.put)
  return (
    <Page title={t('Supermarkt')}>
      <Text className="px-1 text-[15px] text-ink-2">{t('Die Einkaufsliste folgt dem Weg durch euren Markt. Nach ein paar Einkäufen lernt sie die Reihenfolge eurer Filiale.')}</Text>
      <Group>
        {(Object.keys(STORES) as StoreId[]).map((id) => (
          <ListRow key={id} title={STORES[id].name} onPress={() => put('household', { id: 'settings', store: id })} right={household.store === id ? <Check size={20} color={c.primary} /> : undefined} />
        ))}
      </Group>
      {household.route ? (
        <>
          <Text className="px-1 text-[13px] text-ink-2">{t('Gelernte Reihenfolge aktiv.')}</Text>
          <Button label={t('Gelernte Reihenfolge vergessen')} variant="soft" onPress={() => put('household', { id: 'settings', store: household.store })} />
        </>
      ) : null}
    </Page>
  )
}
