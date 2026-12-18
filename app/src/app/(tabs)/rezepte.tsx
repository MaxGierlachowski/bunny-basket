import { perPortion } from '@shared/nutrition.ts'
import { Row, Screen } from '@/components/ui'
import { kcal } from '@/lib/format'
import { useApp } from '@/store'

export default function Recipes() {
  const recipes = useApp((s) => s.recipes)
  const foods = useApp((s) => s.foods)
  return (
    <Screen title="Rezepte">
      {[...recipes.values()].map((r) => (
        <Row key={r.id} title={r.name} sub={r.category === 'prep' ? `Meal Prep · ${r.servings} Boxen` : `${r.servings} Portionen`} value={kcal(perPortion(r.ingredients, r.servings, foods).kcal)} />
      ))}
    </Screen>
  )
}
