import * as Application from 'expo-application'
import { router } from 'expo-router'
import { Switch, Text, View } from 'react-native'
import { STORES, type StoreId } from '@shared/aisles.ts'
import { Button, Group, ListRow, Page, Segmented } from '@/components/ui'
import { analyticsAvailable, setConsent, useAnalytics } from '@/lib/analytics'
import { api, errorText } from '@/lib/api'
import { dialog } from '@/lib/dialog'
import { enableReminders } from '@/lib/reminders'
import { useAuth, useDisplayName } from '@/lib/auth'
import { number } from '@/lib/format'
import { healthName } from '@/lib/health'
import { syncNow, useSyncStatus } from '@/lib/sync'
import { useApp, useHousehold, useProfile } from '@/store'
import type { Appearance, BunnyMoments } from '@shared/prefs.ts'
import { useConnection } from '@/lib/account'
import { setPref, usePref } from '@/store/prefs'
import { forgetAccountOnDevice, useSettings } from '@/store/settings'
import { useSupport, useUnreadReply } from '@/lib/support'
import { useThemeColors } from '@/theme/colors'
import { locale, t } from '@/lib/i18n'

const SYNC_TEXT = { idle: t('Aktuell'), syncing: t('Synchronisiert …'), offline: t('Offline, wird nachgeholt'), error: t('Fehler beim Abgleich') }

export default function Settings() {
  const c = useThemeColors()
  const { claims, signOut, demo } = useAuth()
  const name = useDisplayName()
  const profile = useProfile()
  const store = STORES[useHousehold().store as StoreId] ?? STORES.billa
  const health = useSettings((s) => s.health)
  const ai = useConnection('buddy')
  const appearance = usePref('appearance')
  const bunnyMoments = usePref('bunnyMoments')
  const nudges = usePref('nudges')
  const reminders = usePref('reminders')
  const sync = useSyncStatus((s) => s.status)
  const support = useSupport((s) => s.available) && !demo
  const unread = useUnreadReply()
  const lastSynced = useApp((s) => s.sync.lastSyncedAt)
  const { consent } = useAnalytics()

  const leave = () =>
    demo ? signOut() : dialog(t('Abmelden?'), t('Deine Daten bleiben im Konto und kommen beim nächsten Anmelden zurück.'), [
      { text: t('Abbrechen'), style: 'cancel' },
      { text: t('Abmelden'), style: 'destructive', onPress: signOut },
    ])

  const deleteAccount = () =>
    dialog(t('Konto löschen?'), t('Dein Konto, dein Tagebuch und dein Ziel werden endgültig gelöscht. Teilt ihr einen Haushalt, bleiben Rezepte und Liste bei den anderen.'), [
      { text: t('Abbrechen'), style: 'cancel' },
      {
        text: t('Endgültig löschen'),
        style: 'destructive',
        onPress: async () => {
          try {
            await api('/api/me', { method: 'DELETE' }) // also the AI keys stored with the account
            await forgetAccountOnDevice()
            useSettings.getState().set({ onboarded: false })
            await signOut()
          } catch (e) {
            dialog(t('Hat nicht geklappt'), errorText(e))
          }
        },
      },
    ])

  return (
    <Page title={t('Einstellungen')}>
      <Group>
        <ListRow
          left={
            <View className="size-11 items-center justify-center rounded-full" style={{ backgroundColor: c.personBlue }}>
              <Text className="text-[18px] font-bold text-white">{name.slice(0, 1).toUpperCase()}</Text>
            </View>
          }
          title={name || t('Du')}
          sub={demo ? t('Demo mit Beispieldaten') : (claims?.email ?? undefined)}
        />
      </Group>
      <Group>
        <ListRow title={t('Kalorienziel')} value={`${number(profile.goalKcal)} kcal`} onPress={() => router.push('/settings/goal')} />
        <ListRow title={t('Haushalt')} sub={t('Einladen, beitreten')} onPress={() => router.push('/settings/household')} />
        <ListRow title={t('Supermarkt')} value={store.name} onPress={() => router.push('/settings/store')} />
        <ListRow title={t('Buddy und KI')} value={ai ? t('Verbunden') : t('Aus')} onPress={() => router.push('/settings/ai')} />
        <ListRow title={healthName} value={health ? t('Verbunden') : t('Aus')} onPress={() => router.push('/settings/health')} />
        <ListRow title={t('API')} sub={t('Einkaufsliste mit Bring oder Keep abgleichen')} onPress={() => router.push('/settings/api')} />
        <ListRow title={t('KI-Agenten verbinden (MCP)')} sub={t('Claude und andere Agenten')} onPress={() => router.push('/settings/mcp')} />
      </Group>
      <Text className="px-1 pt-2 text-[13px] font-semibold text-ink-2">{t('DARSTELLUNG')}</Text>
      <Segmented<Appearance>
        options={[
          { value: 'system', label: t('Automatisch') },
          { value: 'light', label: t('Hell') },
          { value: 'dark', label: t('Dunkel') },
        ]}
        value={appearance}
        onChange={(value) => setPref('appearance', value)}
      />
      <Text className="px-1 pt-2 text-[13px] font-semibold text-ink-2">{t('HASEN MOMENTE')}</Text>
      <Segmented<BunnyMoments>
        options={[
          { value: 'aus', label: t('Aus') },
          { value: 'leise', label: t('Ab und zu') },
          { value: 'viel', label: t('Gerne oft') },
        ]}
        value={bunnyMoments}
        onChange={(value) => setPref('bunnyMoments', value)}
      />
      <Group>
        <ListRow title={t('Vorschläge')} sub={t('Vergessen zu loggen?')} right={<Switch value={nudges} onValueChange={(on) => setPref('nudges', on)} trackColor={{ true: c.primary }} />} />
        <ListRow
          title={t('Erinnerungen')}
          sub={t('Heute kochen oder preppen, einkaufen, Sonntag der Wochenplan')}
          right={<Switch value={reminders} onValueChange={(on) => (on ? enableReminders() : setPref('reminders', false))} trackColor={{ true: c.primary }} />}
        />
        {analyticsAvailable ? (
          <ListRow
            title={t('Nutzungsdaten teilen')}
            sub={t('Hilft uns, Bunny Basket besser zu machen')}
            right={<Switch value={consent === true} onValueChange={(on) => void setConsent(on)} trackColor={{ true: c.primary }} />}
          />
        ) : null}
        {demo ? null : <ListRow
          title={t('Synchronisieren')}
          sub={lastSynced ? `${SYNC_TEXT[sync]} · ${new Date(lastSynced).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}` : SYNC_TEXT[sync]}
          value={t('Jetzt')}
          onPress={() => syncNow()}
        />}
      </Group>
      {support ? (
        <Group>
          <ListRow title={t('Schreib uns')} sub={t('Chat mit dem Bunny Basket Team')} value={unread ? t('Neue Antwort') : undefined} onPress={() => router.push('/settings/support')} />
          <ListRow title={t('Feedback geben')} sub={t('Idee, Problem oder Lob')} onPress={() => router.push('/settings/feedback')} />
        </Group>
      ) : null}
      <Button label={demo ? t('Demo beenden') : t('Abmelden')} variant="soft" onPress={leave} />
      {demo ? null : <Button label={t('Konto löschen')} variant="plain" onPress={deleteAccount} />}
      <Text className="pt-2 text-center text-[13px] text-ink-3">
        Bunny Basket {Application.nativeApplicationVersion} ({Application.nativeBuildVersion}) · {t('Lebensmittel: BLS 4.0, Max Rubner-Institut (CC BY 4.0) · Produkte: Open Food Facts (ODbL) · Rezepte: Chefkoch')}
      </Text>
    </Page>
  )
}
