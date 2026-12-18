import { Caption, Button, Row, Screen } from '@/components/ui'
import { useApp } from '@/store'

const dayName = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('de-AT', { weekday: 'long', day: 'numeric', month: 'numeric' })

export default function Plan() {
  const plan = useApp((s) => s.plan)
  const recipes = useApp((s) => s.recipes)
  const toList = useApp((s) => s.planToList)
  return (
    <Screen title="Plan">
      <Caption>Diese Woche</Caption>
      {plan.map((entry) => (
        <Row key={entry.id} title={recipes.get(entry.recipeId)?.name ?? 'Rezept'} sub={`${dayName(entry.day)} · ${entry.slot}`} value={`${entry.portions} Port.`} />
      ))}
      <Button label="Woche auf die Liste" onPress={toList} />
    </Screen>
  )
}
