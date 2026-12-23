import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { Share, Text, View } from 'react-native'
import { Button, Card, Group, ListRow, Page, TextField } from '@/components/ui'
import { track } from '@/lib/analytics'
import { api, errorText } from '@/lib/api'
import { syncNow } from '@/lib/sync'
import { useApp } from '@/store'
import { personColors, useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

type Me = { userId: string; household: { id: string; members: { id: string; name: string }[] } }

/** Haushalt: who shares recipes, plan and list. Invite with a code, or join one. */
export default function HouseholdSettings() {
  const c = useThemeColors()
  const userId = useApp((s) => s.userId)
  const [me, setMe] = useState<Me | null>(null)
  const [invite, setInvite] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(() => {
    api<Me>('/api/me').then(setMe, (e) => setMessage(errorText(e)))
  }, [])
  useFocusEffect(load)

  const createInvite = async () => {
    try {
      const { code } = await api<{ code: string }>('/api/household/invite', { method: 'POST' })
      setInvite(code)
      track('household_invite_created')
      Share.share({ message: t('Komm in unseren Bunny Basket Haushalt! Code: {code}', { code }) })
    } catch (e) {
      setMessage(errorText(e))
    }
  }

  const join = async () => {
    setBusy(true)
    setMessage('')
    try {
      await api('/api/household/join', { method: 'POST', body: { code: code.trim().toUpperCase() } })
      track('household_joined', { source: 'settings' })
      await syncNow()
      setCode('')
      load()
      setMessage(t('Willkommen im Haushalt!'))
    } catch (e) {
      setMessage(errorText(e))
    }
    setBusy(false)
  }

  return (
    <Page title={t('Haushalt')}>
      <Text className="px-1 text-[15px] text-ink-2">{t('Rezepte, Plan und Einkaufsliste teilt ihr. Kalorien, Tagebuch und Ziele bleiben bei jeder Person.')}</Text>
      <Group>
        {(me?.household.members ?? []).map((m, i) => (
          <ListRow
            key={m.id}
            left={
              <View className="size-10 items-center justify-center rounded-full" style={{ backgroundColor: personColors(c)[i % 4] }}>
                <Text className="text-[16px] font-bold text-white">{(m.name || '?').slice(0, 1).toUpperCase()}</Text>
              </View>
            }
            title={m.name || t('Ohne Namen')}
            sub={m.id === userId ? t('Du') : undefined}
          />
        ))}
      </Group>
      <Card className="gap-3">
        <Text className="text-[17px] font-bold text-ink">{t('Jemanden einladen')}</Text>
        {invite ? <Text className="text-center text-[34px] font-bold tracking-[6px] text-primary">{invite}</Text> : null}
        <Text className="text-[13px] text-ink-2">{t('Der Code gilt 7 Tage.')}</Text>
        <Button label={invite ? t('Code nochmal teilen') : t('Einladungscode erstellen')} variant="soft" onPress={invite ? () => Share.share({ message: `Bunny Basket Code: ${invite}` }) : createInvite} />
      </Card>
      <Card className="gap-3">
        <Text className="text-[17px] font-bold text-ink">{t('Einem Haushalt beitreten')}</Text>
        <Text className="text-[13px] text-ink-2">{t('Eure bisherigen Rezepte und die Liste kommen mit in den neuen Haushalt.')}</Text>
        <TextField value={code} onChangeText={setCode} placeholder={t('z.B. K7Q2MX')} autoCapitalize="characters" maxLength={12} />
        <Button label={t('Beitreten')} onPress={join} loading={busy} disabled={code.trim().length < 4} />
      </Card>
      {message ? <Text className="px-1 text-center text-[15px] text-ink-2">{message}</Text> : null}
    </Page>
  )
}
