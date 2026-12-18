import { useLocalSearchParams } from 'expo-router'
import { PlanSheet } from '@/components/PlanSheet'

export default function PlanWhen() {
  const { recipeId } = useLocalSearchParams<{ recipeId?: string }>()
  return <PlanSheet recipeId={recipeId} />
}
