import { useState } from 'react'
import { Text, View } from 'react-native'
import { goalFor } from '@shared/nutrition.ts'
import type { Activity, Aim, Profile } from '@shared/types.ts'
import { number } from '@/lib/format'
import { Bunny } from './Bunny'
import { Chip, Group, ListRow, Segmented, Stepper } from './ui'
import { t } from '@/lib/i18n'

const ACTIVITIES: { value: Activity; label: string }[] = [
  { value: 'wenig', label: t('kaum aktiv') },
  { value: 'leicht', label: t('leicht aktiv') },
  { value: 'mittel', label: 'aktiv' },
  { value: 'sehr', label: t('sehr aktiv') },
]

const DEFAULT_BODY = { heightCm: 170, weightKg: 70, age: 30, sex: 'w' as const, activity: 'leicht' as Activity, aim: 'halten' as Aim }

/** Daily goal: typed in, or worked out from height, weight, age and activity. */
export function GoalEditor({ profile, onChange }: { profile: Profile; onChange: (p: Profile) => void }) {
  const [mode, setMode] = useState<'kenne' | 'rechnen'>(profile.body ? 'rechnen' : 'kenne')
  const body = profile.body ?? DEFAULT_BODY
  const setBody = (patch: Partial<typeof body>) => {
    const next = { ...body, ...patch }
    onChange({ ...profile, body: next, goalKcal: goalFor(next) })
  }
  return (
    <View className="gap-4">
      <Segmented
        options={[
          { value: 'kenne', label: t('Ich kenne es') },
          { value: 'rechnen', label: t('Ausrechnen') },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m)
          if (m === 'rechnen') setBody({})
        }}
      />
      {mode === 'rechnen' ? (
        <>
          <Group>
            <ListRow title={t('Größe')} right={<Stepper value={body.heightCm} onChange={(heightCm) => setBody({ heightCm })} min={120} max={220} format={(v) => `${v} cm`} />} />
            <ListRow title={t('Gewicht')} right={<Stepper value={body.weightKg} onChange={(weightKg) => setBody({ weightKg })} min={35} max={250} format={(v) => `${v} kg`} />} />
            <ListRow title={t('Alter')} right={<Stepper value={body.age} onChange={(age) => setBody({ age })} min={14} max={100} />} />
          </Group>
          <Segmented
            options={[
              { value: 'w', label: t('weiblich') },
              { value: 'm', label: t('männlich') },
            ]}
            value={body.sex}
            onChange={(sex) => setBody({ sex })}
          />
          <View className="flex-row flex-wrap gap-2">
            {ACTIVITIES.map((a) => (
              <Chip key={a.value} label={a.label} selected={body.activity === a.value} onPress={() => setBody({ activity: a.value })} />
            ))}
          </View>
          <Segmented
            options={[
              { value: 'abnehmen', label: t('Abnehmen') },
              { value: 'halten', label: t('Halten') },
              { value: 'zunehmen', label: t('Zunehmen') },
            ]}
            value={body.aim}
            onChange={(aim) => setBody({ aim })}
          />
        </>
      ) : (
        <View className="items-center py-2">
          <Stepper value={profile.goalKcal} onChange={(goalKcal) => onChange({ ...profile, goalKcal, body: undefined })} step={50} min={1000} max={5000} format={(v) => `${number(v)} kcal`} />
        </View>
      )}
      <View className="flex-row items-center gap-4 rounded-card bg-primary-soft p-4">
        <Bunny pose="happy" size={80} />
        <View className="flex-1">
          <Text className="text-[13px] text-ink-2">{t('Dein Tagesziel')}</Text>
          <Text className="font-rounded text-[30px] text-primary">{number(profile.goalKcal)} kcal</Text>
        </View>
      </View>
    </View>
  )
}
