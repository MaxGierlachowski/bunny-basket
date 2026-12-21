import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, Text, View } from 'react-native'
import type { Department } from '@shared/types.ts'
import { Button, Chip, Sheet, SheetHeader, Stepper, TextField } from '@/components/ui'
import { departmentNames, grams } from '@/lib/format'
import { useApp } from '@/store'
import { t } from '@/lib/i18n'

/** Artikel bearbeiten: amount, note, department, remove. */
export default function EditItem() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const item = useApp((s) => s.list[id])
  const [draft, setDraft] = useState(item)
  if (!item || !draft) return null
  const save = () => {
    useApp.getState().put('list', draft)
    router.back()
  }
  return (
    <Sheet>
      <SheetHeader title={item.name} left={{ label: t('Abbrechen'), onPress: router.back }} right={{ label: t('Fertig'), onPress: save }} />
      <TextField label={t('Name')} value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} />
      <View className="flex-row items-center justify-between rounded-card bg-surface p-3">
        <Text className="text-[17px] text-ink">{t('Menge')}</Text>
        <Stepper value={draft.grams ?? 0} step={50} max={10000} onChange={(g) => setDraft({ ...draft, grams: g || undefined })} format={(v) => (v ? grams(v) : 'egal')} />
      </View>
      <TextField label={t('Notiz')} value={draft.note ?? ''} onChangeText={(note) => setDraft({ ...draft, note: note || undefined })} placeholder={t('z.B. 2 Becher, Bio')} maxLength={40} />
      <Text className="px-1 text-[13px] font-semibold text-ink-2">{t('Abteilung')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {(Object.keys(departmentNames) as Department[]).map((d) => (
          <Chip key={d} label={departmentNames[d]} selected={draft.department === d} onPress={() => setDraft({ ...draft, department: d })} />
        ))}
      </ScrollView>
      <Button
        label={t('Von der Liste nehmen')}
        variant="danger"
        onPress={() => {
          useApp.getState().remove('list', item.id)
          router.back()
        }}
      />
    </Sheet>
  )
}
