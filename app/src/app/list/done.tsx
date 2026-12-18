import { router } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { Bunny } from '@/components/Bunny'
import { Button, Sheet } from '@/components/ui'
import { finishShopping } from '@/lib/actions'
import { useRows } from '@/store'

/** Einkauf fertig: clears the cart and learns the route of the store (a bunny moment). */
export default function ShoppingDone() {
  const inCart = useRows('list').filter((i) => i.done).length
  const [bought, setBought] = useState<number | null>(null)
  return (
    <Sheet scroll={false}>
      <View className="flex-1 items-center justify-center gap-3">
        <Bunny pose="basket" size={150} />
        <Text className="text-center text-[26px] font-bold text-ink">{bought === null ? 'Einkauf fertig?' : 'Alles im Korb!'}</Text>
        <Text className="text-center text-[15px] text-ink-2">
          {bought === null
            ? `${inCart} Sachen sind im Wagen. Sie verschwinden von der Liste, der Rest bleibt.`
            : `${bought} Sachen erledigt. Die Reihenfolge merkt sich die Liste für euren Markt.`}
        </Text>
      </View>
      {bought === null ? <Button label="Einkauf abschließen" onPress={() => setBought(finishShopping())} /> : <Button label="Super" onPress={() => router.back()} />}
    </Sheet>
  )
}
