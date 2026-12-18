import { useLocalSearchParams } from 'expo-router'
import type { MealSlot } from '@shared/types.ts'
import { PlanSheet } from '@/components/PlanSheet'

export default function PickRecipe() {
  const { day, slot } = useLocalSearchParams<{ day: string; slot: MealSlot }>()
  return <PlanSheet day={day} slot={slot} />
}
