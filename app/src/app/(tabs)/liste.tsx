import { ScrollView } from 'react-native'
import { STORES, sortByRoute, type StoreId } from '@shared/aisles.ts'
import { Chip, Row, Screen } from '@/components/ui'
import { departmentNames, grams } from '@/lib/format'
import { storeRoute, useApp } from '@/store'

export default function List() {
  const { list, store, setStore, toggleItem } = useApp()
  const items = sortByRoute(list, storeRoute(store))
  return (
    <Screen title="Liste">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
        {(Object.keys(STORES) as StoreId[]).map((id) => (
          <Chip key={id} label={STORES[id].name} selected={id === store} onPress={() => setStore(id)} />
        ))}
      </ScrollView>
      {items.map((item) => (
        <Row key={item.id} title={item.name} sub={departmentNames[item.department]} value={grams(item.grams)} done={item.done} onPress={() => toggleItem(item.id)} />
      ))}
    </Screen>
  )
}
