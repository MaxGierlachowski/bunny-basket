import { Text, View } from 'react-native'
import { shortName } from '@shared/foods.ts'
import type { Food } from '@shared/types.ts'
import { foodMeta } from '@/lib/format'
import { ListRow } from './ui'

/** No product photos: a soft tile with the first letter. */
export function LetterTile({ name, size = 40 }: { name: string; size?: number }) {
  return (
    <View className="items-center justify-center rounded-[12px] bg-primary-soft" style={{ width: size, height: size }}>
      <Text className="font-rounded text-primary" style={{ fontSize: size * 0.45 }}>
        {name.trim().slice(0, 1).toUpperCase() || '?'}
      </Text>
    </View>
  )
}

/** A food in a search result: clean name, brand and kcal below. */
export function FoodRow({ food, onPress, right }: { food: Food; onPress: () => void; right?: React.ReactNode }) {
  const name = shortName(food)
  return <ListRow left={<LetterTile name={name} />} title={name} sub={foodMeta(food)} onPress={onPress} right={right} />
}
