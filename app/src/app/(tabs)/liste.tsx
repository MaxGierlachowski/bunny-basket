import { router } from 'expo-router'
import { Ellipsis, Share as ShareIcon } from 'lucide-react-native'
import { useMemo, useState } from 'react'
import { Share, Text, useWindowDimensions, View } from 'react-native'
import { shortName } from '@shared/foods.ts'
import { STORES, sortByRoute, type StoreId } from '@shared/aisles.ts'
import type { Department, Food, ListItem } from '@shared/types.ts'
import { Emoji } from '@/components/Emoji'
import { ItemTile, type TileState } from '@/components/ItemTile'
import { QuickBar } from '@/components/QuickBar'
import { Button, EmptyState, IconButton, Screen, SearchField, SectionHeader } from '@/components/ui'
import { departmentEmoji } from '@/data/art'
import { addToList, rememberFood, toggleItem } from '@/lib/actions'
import { track } from '@/lib/analytics'
import { dialog } from '@/lib/dialog'
import { useFoodSearch } from '@/lib/foodSearch'
import { departmentNames, grams } from '@/lib/format'
import { alive, useApp, useFoods, useHousehold, useRows } from '@/store'
import { t } from '@/lib/i18n'

const STAPLES = ['milch', 'eier', 'butter', 'mischbrot', 'bananen', 'aepfel', 'tomaten', 'gurke', 'zwiebeln', 'joghurt-natur', 'gouda', 'kuechenrolle']

const qtyOf = (item: ListItem) => [grams(item.grams), item.note].filter(Boolean).join(' · ')

export default function List() {
  const width = useWindowDimensions().width
  const tile = (width - 32 - 3 * 8) / 4
  const [query, setQuery] = useState('')
  const foods = useFoods()
  const household = useHousehold()
  const userId = useApp((s) => s.userId)
  const items = useRows('list')
  const store = STORES[household.store as StoreId] ?? STORES.billa
  const route = household.route?.length ? household.route : store.route
  const open = items.filter((i) => !i.done)
  const inCart = items.filter((i) => i.done)

  const sections = useMemo(() => {
    const sorted = sortByRoute(items, route)
    const groups = new Map<Department, ListItem[]>()
    for (const item of sorted.filter((i) => !i.done)) groups.set(item.department, [...(groups.get(item.department) ?? []), item])
    return [...groups]
  }, [items, route])

  const q = query.trim().toLowerCase()
  const search = useFoodSearch(query, 11)
  const results = search.foods
  const staples = STAPLES.map((id) => foods.get(id)).filter((f) => f && !open.some((i) => i.id === f.id)).slice(0, 8)

  const stateOf = (item: ListItem): TileState => (item.done ? 'cart' : item.recipe ? 'recipe' : item.addedBy && userId && item.addedBy !== userId ? 'partner' : 'open')

  const add = (food: { id?: string; name: string; department: Department; source?: Food['source'] }) => {
    if (food.id) rememberFood(food as Food)
    addToList([{ foodId: food.id, name: food.id ? shortName(food) : food.name, department: food.department }])
    track('list_item_added', { source: 'list' })
    setQuery('')
  }

  const more = () =>
    dialog(t('Liste'), undefined, [
      { text: `Supermarkt: ${store.name}`, onPress: () => router.push('/settings/store') },
      { text: t('Erledigte entfernen'), onPress: () => inCart.forEach((i) => useApp.getState().remove('list', i.id)) },
      {
        text: t('Liste leeren'),
        style: 'destructive',
        onPress: () => alive(useApp.getState().list).forEach((i) => useApp.getState().remove('list', i.id)),
      },
      { text: t('Abbrechen'), style: 'cancel' },
    ])

  const share = () => Share.share({ message: sections.map(([d, list]) => `${departmentNames[d]}\n${list.map((i) => `• ${i.name}${qtyOf(i) ? ` (${qtyOf(i)})` : ''}`).join('\n')}`).join('\n\n') })

  return (
    <Screen
      subtitle={`${store.name} · ${open.length} offen`}
      title={t('Liste')}
      trailing={
        <>
          <IconButton icon={ShareIcon} label={t('Liste teilen')} onPress={share} />
          <IconButton icon={Ellipsis} label={t('Mehr')} onPress={more} />
        </>
      }
      footer={<QuickBar progress={inCart.length ? { done: inCart.length, total: items.length } : undefined} />}
      sticky={<SearchField value={query} onChangeText={setQuery} placeholder={t('Was brauchst du?')} onSubmit={() => q && add(results[0] ?? { name: query.trim(), department: 'sonstiges' })} />}
    >

      {q ? (
        <View className="flex-row flex-wrap gap-2">
          {results.map((food) => {
            const onList = open.find((i) => i.id === food.id)
            return <ItemTile key={food.id} name={shortName(food)} qty={food.brand} department={food.department} size={tile} state={onList ? 'open' : 'catalog'} onPress={() => add(food)} />
          })}
          {!results.some((f) => shortName(f).toLowerCase() === q) ? <ItemTile name={query.trim()} department="sonstiges" qty={t('Eigenes')} size={tile} state="catalog" onPress={() => add({ name: query.trim(), department: 'sonstiges' })} /> : null}
        </View>
      ) : null}

      {!q && items.length === 0 ? <EmptyState pose="basket" title={t('Die Liste ist leer')} text={t('Tipp oben, was ihr braucht, oder schick die Zutaten vom Wochenplan hierher.')} /> : null}

      {!q &&
        sections.map(([department, list]) => (
          <View key={department} className="gap-1.5">
            <SectionHeader title={departmentNames[department]} count={list.length} left={<Emoji name={departmentEmoji(department)} size={18} />} />
            <View className="flex-row flex-wrap gap-2">
              {list.map((item) => (
                <ItemTile key={item.id} name={item.name} department={item.department} qty={qtyOf(item)} size={tile} state={stateOf(item)} onPress={() => toggleItem(item)} onLongPress={() => router.push({ pathname: '/list/item', params: { id: item.id } })} />
              ))}
            </View>
          </View>
        ))}

      {!q && inCart.length ? (
        <View className="gap-1.5">
          <SectionHeader title={t('Im Wagen')} count={inCart.length} />
          <View className="flex-row flex-wrap gap-2">
            {inCart.map((item) => (
              <ItemTile key={item.id} name={item.name} department={item.department} qty={qtyOf(item)} size={tile} state="cart" onPress={() => toggleItem(item)} />
            ))}
          </View>
          <Button label={t('Einkauf fertig')} onPress={() => router.push('/list/done')} className="mt-2" />
        </View>
      ) : null}

      {!q && staples.length ? (
        <View className="gap-1.5">
          <SectionHeader title={t('Oft gebraucht')} />
          <View className="flex-row flex-wrap gap-2">
            {staples.map((food) => (
              <ItemTile key={food!.id} name={food!.name} department={food!.department} size={tile} state="catalog" onPress={() => add(food!)} />
            ))}
          </View>
        </View>
      ) : null}
      <Text className="px-1 pt-2 text-[13px] text-ink-3">{t('Tippen legt es in den Wagen. Lange drücken zum Bearbeiten.')}</Text>
    </Screen>
  )
}
