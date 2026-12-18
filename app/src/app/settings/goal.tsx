import { router } from 'expo-router'
import { useState } from 'react'
import { GoalEditor } from '@/components/GoalEditor'
import { Sheet, SheetHeader } from '@/components/ui'
import { useApp, useProfile } from '@/store'

export default function GoalSettings() {
  const [profile, setProfile] = useState(useProfile())
  const save = () => {
    useApp.getState().put('profile', profile)
    router.back()
  }
  return (
    <Sheet>
      <SheetHeader title="Kalorienziel" left={{ label: 'Abbrechen', onPress: router.back }} right={{ label: 'Sichern', onPress: save }} />
      <GoalEditor profile={profile} onChange={setProfile} />
    </Sheet>
  )
}
