import { router, useLocalSearchParams } from 'expo-router'
import { Camera } from 'lucide-react-native'
import { useState } from 'react'
import { Text, View } from 'react-native'
import type { Department, Food, MealSlot } from '@shared/types.ts'
import { Button, Chip, Segmented, Sheet, SheetHeader, TextField } from '@/components/ui'
import { addToList } from '@/lib/actions'
import { ApiError, errorText } from '@/lib/api'
import { departmentNames } from '@/lib/format'
import { readLabelPhoto } from '@/lib/label'
import { photoBase64 } from '@/lib/media'
import { deliverFood, isWaitingForFood } from '@/lib/pick'
import { newId, useApp, useFoods } from '@/store'
import { useCanReadPhotos } from '@/store/settings'
import { t } from '@/lib/i18n'

const DEPARTMENTS: Department[] = ['obst-gemuese', 'kuehlregal', 'brot', 'fleisch-fisch', 'trocken', 'konserven', 'fruehstueck', 'suesses', 'getraenke', 'tiefkuehl', 'backen', 'sonstiges']

const num = (text: string) => Math.max(0, Number(text.replace(',', '.')) || 0)
const text = (n?: number) => (n ? String(n).replace('.', ',') : '')

/**
 * Eigenes Produkt: what is not in the database (or a barcode nobody knows yet) with values from the pack.
 * mode says where it goes next: log (amount sheet), pick (back to the recipe or Mahlzeit), list.
 * from: a scanned product whose values are wrong. Its values are the start, the corrected copy replaces it for this barcode.
 */
export default function NewFood() {
  const params = useLocalSearchParams<{ name?: string; barcode?: string; from?: string; mode?: 'log' | 'pick' | 'list'; slot?: MealSlot }>()
  const from = useFoods().get(params.from ?? '')
  const barcode = params.barcode ?? from?.barcode
  const [name, setName] = useState(params.name ?? from?.name ?? '')
  const [brand, setBrand] = useState(from?.brand ?? '')
  const [unit, setUnit] = useState<'g' | 'ml'>(from?.unit === 'ml' ? 'ml' : 'g')
  const [values, setValues] = useState({ kcal: text(from?.per100.kcal), protein: text(from?.per100.protein), carbs: text(from?.per100.carbs), fat: text(from?.per100.fat) })
  const [department, setDepartment] = useState<Department>(from?.department ?? 'sonstiges')
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canRead = useCanReadPhotos()
  const set = (key: keyof typeof values) => (text: string) => setValues((v) => ({ ...v, [key]: text }))

  /** Photo of the nutrition table: the AI reads the values per 100 g, the person checks them. */
  const readLabel = async () => {
    const shot = await photoBase64('camera', 2000)
    if (!shot) return
    setReading(true)
    setError('')
    setNotice('')
    try {
      const label = await readLabelPhoto(shot)
      setValues({ kcal: text(label.kcal), protein: text(label.protein), carbs: text(label.carbs), fat: text(label.fat) })
      setUnit(label.unit)
      if (!name.trim() && label.name) setName(label.name)
      if (!brand.trim() && label.brand) setBrand(label.brand)
      setNotice(t('Gelesen: {kcal} kcal pro 100 {unit}. Bitte kurz prüfen.', { kcal: label.kcal, unit: label.unit }))
    } catch (e) {
      setError(e instanceof ApiError ? errorText(e) : String((e as Error).message))
    } finally {
      setReading(false)
    }
  }

  const save = () => {
    const food: Food = {
      id: from?.source === 'own' ? from.id : barcode ? `own:${barcode}` : `own-${newId()}`,
      name: name.trim(),
      source: 'own',
      department,
      per100: { kcal: num(values.kcal), protein: num(values.protein), carbs: num(values.carbs), fat: num(values.fat) },
      ...(brand.trim() && { brand: brand.trim() }),
      ...(barcode && { barcode }),
      ...(unit === 'ml' && { unit: 'ml' as const }),
    }
    useApp.getState().put('food', food)
    // Corrected from the amount sheet: back to it, it shows the corrected product from now on
    if (params.mode === 'log' && params.from) return router.back()
    if (params.mode === 'log') return router.replace({ pathname: '/log/food', params: { id: food.id, slot: params.slot } })
    if (params.mode === 'pick' && isWaitingForFood()) {
      deliverFood(food)
      return router.back()
    }
    if (params.mode === 'list') addToList([{ foodId: food.id, name: food.name, department: food.department }])
    router.back()
  }

  return (
    <Sheet>
      <SheetHeader title={from ? 'Werte korrigieren' : t('Eigenes Produkt')} left={{ label: t('Abbrechen'), onPress: router.back }} right={{ label: t('Sichern'), onPress: save, disabled: !name.trim() }} />
      <Text className="px-1 text-[15px] text-ink-2">
        {from
          ? t('Trag die Werte pro 100 g von der Packung ein oder fotografiere die Nährwerttabelle. Beim nächsten Scan nehmen wir deine Werte.')
          : params.barcode
            ? t('Barcode {code} kennen wir noch nicht. Trag die Werte von der Packung ein, beim nächsten Scan ist es da.', { code: params.barcode })
            : t('Trag die Werte pro 100 g von der Packung ein oder fotografiere die Nährwerttabelle.')}
      </Text>
      {canRead ? (
        <Button label={reading ? t('Etikett wird gelesen …') : t('Nährwerttabelle fotografieren')} icon={Camera} variant="soft" onPress={readLabel} disabled={reading} loading={reading} />
      ) : (
        <Text className="px-1 text-[13px] text-ink-3">Mit einem KI Schlüssel (Einstellungen, Buddy und KI) liest die App die Werte aus einem Foto.</Text>
      )}
      {error ? <Text className="px-1 text-[15px] text-danger">{error}</Text> : null}
      {notice ? <Text className="px-1 text-[15px] text-primary">{notice}</Text> : null}
      <TextField label={t('Name')} value={name} onChangeText={setName} placeholder={t('z. B. Hafer Porridge Apfel')} autoFocus={!name} />
      <TextField label={t('Marke (optional)')} value={brand} onChangeText={setBrand} placeholder={t('z. B. Spar')} />
      <Segmented
        options={[
          { value: 'g', label: t('pro 100 g') },
          { value: 'ml', label: t('pro 100 ml') },
        ]}
        value={unit}
        onChange={setUnit}
      />
      <View className="flex-row gap-2">
        <TextField className="flex-1" label="kcal" value={values.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" placeholder="0" />
        <TextField className="flex-1" label={t('Eiweiß g')} value={values.protein} onChangeText={set('protein')} keyboardType="decimal-pad" placeholder="0" />
      </View>
      <View className="flex-row gap-2">
        <TextField className="flex-1" label={t('Kohlenhydr. g')} value={values.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" placeholder="0" />
        <TextField className="flex-1" label={t('Fett g')} value={values.fat} onChangeText={set('fat')} keyboardType="decimal-pad" placeholder="0" />
      </View>
      <Text className="px-1 pt-1 text-[13px] font-semibold text-ink-2">Wo im Geschäft?</Text>
      <View className="flex-row flex-wrap gap-2">
        {DEPARTMENTS.map((d) => (
          <Chip key={d} label={departmentNames[d]} selected={d === department} onPress={() => setDepartment(d)} />
        ))}
      </View>
      <Button label={t('Produkt sichern')} onPress={save} disabled={!name.trim()} />
    </Sheet>
  )
}
