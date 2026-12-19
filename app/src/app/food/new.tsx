import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import type { Department, Food, MealSlot } from '@shared/types.ts'
import { Button, Chip, Segmented, Sheet, SheetHeader, TextField } from '@/components/ui'
import { addToList } from '@/lib/actions'
import { departmentNames } from '@/lib/format'
import { deliverFood, isWaitingForFood } from '@/lib/pick'
import { newId, useApp } from '@/store'

const DEPARTMENTS: Department[] = ['obst-gemuese', 'kuehlregal', 'brot', 'fleisch-fisch', 'trocken', 'konserven', 'fruehstueck', 'suesses', 'getraenke', 'tiefkuehl', 'backen', 'sonstiges']

const num = (text: string) => Math.max(0, Number(text.replace(',', '.')) || 0)

/**
 * Eigenes Produkt: what is not in the database (or a barcode nobody knows yet) with values from the pack.
 * mode says where it goes next: log (amount sheet), pick (back to the recipe or Mahlzeit), list.
 */
export default function NewFood() {
  const params = useLocalSearchParams<{ name?: string; barcode?: string; mode?: 'log' | 'pick' | 'list'; slot?: MealSlot }>()
  const [name, setName] = useState(params.name ?? '')
  const [brand, setBrand] = useState('')
  const [unit, setUnit] = useState<'g' | 'ml'>('g')
  const [values, setValues] = useState({ kcal: '', protein: '', carbs: '', fat: '' })
  const [department, setDepartment] = useState<Department>('sonstiges')
  const set = (key: keyof typeof values) => (text: string) => setValues((v) => ({ ...v, [key]: text }))

  const save = () => {
    const food: Food = {
      id: params.barcode ? `own:${params.barcode}` : `own-${newId()}`,
      name: name.trim(),
      source: 'own',
      department,
      per100: { kcal: num(values.kcal), protein: num(values.protein), carbs: num(values.carbs), fat: num(values.fat) },
      ...(brand.trim() && { brand: brand.trim() }),
      ...(params.barcode && { barcode: params.barcode }),
      ...(unit === 'ml' && { unit: 'ml' as const }),
    }
    useApp.getState().put('food', food)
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
      <SheetHeader title="Eigenes Produkt" left={{ label: 'Abbrechen', onPress: router.back }} right={{ label: 'Sichern', onPress: save, disabled: !name.trim() }} />
      {params.barcode ? <Text className="px-1 text-[15px] text-ink-2">Barcode {params.barcode} kennen wir noch nicht. Trag die Werte von der Packung ein, beim nächsten Scan ist es da.</Text> : null}
      <TextField label="Name" value={name} onChangeText={setName} placeholder="z. B. Hafer Porridge Apfel" autoFocus={!name} />
      <TextField label="Marke (optional)" value={brand} onChangeText={setBrand} placeholder="z. B. Spar" />
      <Segmented
        options={[
          { value: 'g', label: 'pro 100 g' },
          { value: 'ml', label: 'pro 100 ml' },
        ]}
        value={unit}
        onChange={setUnit}
      />
      <View className="flex-row gap-2">
        <TextField className="flex-1" label="kcal" value={values.kcal} onChangeText={set('kcal')} keyboardType="decimal-pad" placeholder="0" />
        <TextField className="flex-1" label="Eiweiß g" value={values.protein} onChangeText={set('protein')} keyboardType="decimal-pad" placeholder="0" />
      </View>
      <View className="flex-row gap-2">
        <TextField className="flex-1" label="Kohlenhydr. g" value={values.carbs} onChangeText={set('carbs')} keyboardType="decimal-pad" placeholder="0" />
        <TextField className="flex-1" label="Fett g" value={values.fat} onChangeText={set('fat')} keyboardType="decimal-pad" placeholder="0" />
      </View>
      <Text className="px-1 pt-1 text-[13px] font-semibold text-ink-2">Wo im Geschäft?</Text>
      <View className="flex-row flex-wrap gap-2">
        {DEPARTMENTS.map((d) => (
          <Chip key={d} label={departmentNames[d]} selected={d === department} onPress={() => setDepartment(d)} />
        ))}
      </View>
      <Button label="Produkt sichern" onPress={save} disabled={!name.trim()} />
    </Sheet>
  )
}
