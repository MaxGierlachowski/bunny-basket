import { router } from 'expo-router'
import { useState } from 'react'
import { GoalEditor } from '@/components/GoalEditor'
import { Sheet, SheetHeader } from '@/components/ui'
import { useApp, useProfile } from '@/store'
import { t } from '@/lib/i18n'

export default function GoalSettings() {
  const [profile, setProfile] = useState(useProfile())
  const save = () => {
    useApp.getState().put('profile', profile)
    router.back()
  }
  return (
    <Sheet>
      <SheetHeader title={t('Kalorienziel')} left={{ label: t('Abbrechen'), onPress: router.back }} right={{ label: t('Sichern'), onPress: save }} />
      <GoalEditor profile={profile} onChange={setProfile} />
    </Sheet>
  )
}
