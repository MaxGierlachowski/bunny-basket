import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, Text } from 'react-native'
import type { BuddyWidget } from '@shared/buddy.ts'
import { itemFromLine, matchFood } from '@shared/ingredients.ts'
import { DishTile } from './Dish'
import { Button, Card } from './ui'
import { addToList, ingredientsFromItems, logEstimate, planRecipe, planToList, saveRecipe } from '@/lib/actions'
import { track } from '@/lib/analytics'
import { relativeDay, slotNames } from '@/lib/days'
import { number } from '@/lib/format'
import { newId, useFoods, useRecipes } from '@/store'
import { t } from '@/lib/i18n'

/** A suggestion inside the chat. Nothing changes until the person taps its button. */
export function BuddyWidgetCard({ widget }: { widget: BuddyWidget }) {
  const recipes = useRecipes()
  const foods = useFoods()
  const [done, setDone] = useState(false)
  const action = (label: string, doneLabel: string, run: () => void) => (
    <Button
      small
      label={done ? doneLabel : label}
      variant={done ? 'soft' : 'primary'}
      disabled={done}
      onPress={() => {
        run()
        setDone(true)
      }}
    />
  )

  if (widget.type === 'recipes')
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {widget.recipeIds.flatMap((id) => {
          const recipe = recipes.get(id)
          if (!recipe) return []
          return (
            <Pressable key={id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id } })} className="w-40 gap-2 rounded-card bg-surface p-3 active:opacity-75">
              <DishTile recipe={recipe} size={56} />
              <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>
                {recipe.name}
              </Text>
              {recipe.minutes ? <Text className="text-[13px] text-ink-2">{recipe.minutes} min</Text> : null}
            </Pressable>
          )
        })}
      </ScrollView>
    )

  if (widget.type === 'plan') {
    const recipe = recipes.get(widget.recipeId)
    if (!recipe) return null
    const entry = { id: newId(), day: widget.day, slot: widget.slot, recipeId: recipe.id, portions: widget.portions }
    return (
      <Card className="gap-2">
        <Text className="text-[15px] font-semibold text-ink">{recipe.name}</Text>
        <Text className="text-[13px] text-ink-2">
          {relativeDay(widget.day)}, {slotNames[widget.slot]} · {t('{n} Portionen', { n: number(widget.portions, 1) })}{widget.addToList ? ` · ${t('Zutaten auf die Liste')}` : ''}
        </Text>
        {action(t('Einplanen'), t('Eingeplant'), () => {
          planRecipe(recipe.id, widget.day, widget.slot, widget.portions)
          if (widget.addToList) planToList([entry], recipes, foods)
        })}
      </Card>
    )
  }

  if (widget.type === 'list')
    return (
      <Card className="gap-2">
        {widget.items.map((item) => (
          <Text key={item.name} className="text-[15px] text-ink">
            • {item.name}
            {item.grams ? ` (${item.grams} g)` : ''}
          </Text>
        ))}
        {action(t('Auf die Liste'), t('Auf der Liste'), () =>
          addToList(
            widget.items.map((item) => {
              const food = matchFood(item.name)
              return { name: item.name, foodId: food?.id, department: food?.department ?? 'sonstiges', grams: item.grams }
            }),
          ),
        )}
      </Card>
    )

  if (widget.type === 'log') {
    const { name, slot, day, ...n } = widget.entry
    return (
      <Card className="gap-2">
        <Text className="text-[15px] font-semibold text-ink">{name}</Text>
        <Text className="text-[13px] text-ink-2">
          {number(n.kcal)} kcal · {t('E@@macro')} {number(n.protein)} g · {t('K@@macro')} {number(n.carbs)} g · {t('F@@macro')} {number(n.fat)} g · {slotNames[slot]}
        </Text>
        {action(t('Loggen'), t('Geloggt'), () => logEstimate(name, n, slot, day))}
      </Card>
    )
  }

  const { recipe } = widget
  return (
    <Card className="gap-2">
      <Text className="text-[15px] font-semibold text-ink">{recipe.name}</Text>
      <Text className="text-[13px] text-ink-2" numberOfLines={3}>
        {t('{n} Portionen', { n: recipe.servings })} · {recipe.ingredients.join(', ')}
      </Text>
      {action(t('Als Rezept speichern'), t('Gespeichert'), () => {
        const id = newId()
        saveRecipe({ id, name: recipe.name, servings: recipe.servings, category: recipe.category, steps: recipe.steps, ingredients: ingredientsFromItems(recipe.ingredients.map(itemFromLine), foods) })
        track('recipe_added', { source: 'buddy' })
        router.push({ pathname: '/recipe/[id]', params: { id } })
      })}
    </Card>
  )
}

export const widgetKey = (w: BuddyWidget, i: number) => `${w.type}-${i}`
