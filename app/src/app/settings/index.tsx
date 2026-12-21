import * as Application from 'expo-application'
import { router } from 'expo-router'
import { Switch, Text, View } from 'react-native'
import { STORES, type StoreId } from '@shared/aisles.ts'
import { Button, Group, ListRow, Page, Segmented } from '@/components/ui'
import { api, errorText } from '@/lib/api'
import { dialog } from '@/lib/dialog'
import { enableReminders } from '@/lib/reminders'
import { useAuth, useDisplayName } from '@/lib/auth'
import { number } from '@/lib/format'
import { healthName } from '@/lib/health'
import { syncNow, useSyncStatus } from '@/lib/sync'
import { useApp, useHousehold, useProfile } from '@/store'
import { saveAiKey, useSettings, type Appearance, type BunnyMoments } from '@/store/settings'
import { useThemeColors } from '@/theme/colors'

const SYNC_TEXT = { idle: 'Aktuell', syncing: 'Synchronisiert …', offline: 'Offline, wird nachgeholt', error: 'Fehler beim Abgleich' }

export default function Settings() {
  const c = useThemeColors()
  const { claims, signOut } = useAuth()
  const name = useDisplayName()
  const profile = useProfile()
  const store = STORES[useHousehold().store as StoreId] ?? STORES.billa
  const settings = useSettings()
  const sync = useSyncStatus((s) => s.status)
  const lastSynced = useApp((s) => s.sync.lastSyncedAt)

  const leave = () =>
    dialog('Abmelden?', 'Deine Daten bleiben im Konto und kommen beim nächsten Anmelden zurück.', [
      { text: 'Abbrechen', style: 'cancel' },
      { text: 'Abmelden', style: 'destructive', onPress: signOut },
    ])

  const deleteAccount = () =>
    dialog('Konto löschen?', 'Dein Konto, dein Tagebuch und dein Ziel werden endgültig gelöscht. Teilt ihr einen Haushalt, bleiben Rezepte und Liste bei den anderen.', [
      { text: 'Abbrechen', style: 'cancel' },
      {
        text: 'Endgültig löschen',
        style: 'destructive',
        onPress: async () => {
          try {
            await api('/api/me', { method: 'DELETE' })
            await saveAiKey(null)
            useSettings.getState().set({ onboarded: false })
            await signOut()
          } catch (e) {
            dialog('Hat nicht geklappt', errorText(e))
          }
        },
      },
    ])

  return (
    <Page title="Einstellungen">
      <Group>
        <ListRow
          left={
            <View className="size-11 items-center justify-center rounded-full" style={{ backgroundColor: c.personMax }}>
              <Text className="text-[18px] font-bold text-white">{name.slice(0, 1).toUpperCase()}</Text>
            </View>
          }
          title={name || 'Du'}
          sub={claims?.email ?? undefined}
        />
      </Group>
      <Group>
        <ListRow title="Kalorienziel" value={`${number(profile.goalKcal)} kcal`} onPress={() => router.push('/settings/goal')} />
        <ListRow title="Haushalt" sub="Einladen, beitreten" onPress={() => router.push('/settings/household')} />
        <ListRow title="Supermarkt" value={store.name} onPress={() => router.push('/settings/store')} />
        <ListRow title="Buddy und KI" value={settings.ai.connected ? 'Verbunden' : 'Aus'} onPress={() => router.push('/settings/ai')} />
        <ListRow title={healthName} value={settings.health ? 'Verbunden' : 'Aus'} onPress={() => router.push('/settings/health')} />
        <ListRow title="API" sub="Einkaufsliste mit Bring oder Keep abgleichen" onPress={() => router.push('/settings/api')} />
      </Group>
      <Text className="px-1 pt-2 text-[13px] font-semibold text-ink-2">DARSTELLUNG</Text>
      <Segmented<Appearance>
        options={[
          { value: 'system', label: 'Automatisch' },
          { value: 'light', label: 'Hell' },
          { value: 'dark', label: 'Dunkel' },
        ]}
        value={settings.appearance}
        onChange={(appearance) => settings.set({ appearance })}
      />
      <Text className="px-1 pt-2 text-[13px] font-semibold text-ink-2">HASEN MOMENTE</Text>
      <Segmented<BunnyMoments>
        options={[
          { value: 'aus', label: 'Aus' },
          { value: 'leise', label: 'Ab und zu' },
          { value: 'viel', label: 'Gerne oft' },
        ]}
        value={settings.bunnyMoments}
        onChange={(bunnyMoments) => settings.set({ bunnyMoments })}
      />
      <Group>
        <ListRow title="Vorschläge" sub="Vergessen zu loggen?" right={<Switch value={settings.nudges} onValueChange={(nudges) => settings.set({ nudges })} trackColor={{ true: c.primary }} />} />
        <ListRow
          title="Erinnerungen"
          sub="Heute kochen oder preppen, einkaufen, Sonntag der Wochenplan"
          right={<Switch value={settings.reminders} onValueChange={(on) => (on ? enableReminders() : settings.set({ reminders: false }))} trackColor={{ true: c.primary }} />}
        />
        <ListRow
          title="Synchronisieren"
          sub={lastSynced ? `${SYNC_TEXT[sync]} · ${new Date(lastSynced).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' })}` : SYNC_TEXT[sync]}
          value="Jetzt"
          onPress={() => syncNow()}
        />
      </Group>
      <Button label="Abmelden" variant="soft" onPress={leave} />
      <Button label="Konto löschen" variant="plain" onPress={deleteAccount} />
      <Text className="pt-2 text-center text-[13px] text-ink-3">
        Bunny Basket {Application.nativeApplicationVersion} ({Application.nativeBuildVersion}) · Lebensmittel: BLS 4.0, Max Rubner-Institut (CC BY 4.0) · Produkte: Open Food Facts (ODbL) · Rezepte: Chefkoch
      </Text>
    </Page>
  )
}
