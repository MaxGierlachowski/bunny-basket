import { Text } from 'react-native'
import { add, round, zero } from '@shared/nutrition.ts'
import { Caption, Card, Row, Screen } from '@/components/ui'
import { kcal } from '@/lib/format'
import { useApp } from '@/store'

const GOAL = 2000

export default function Today() {
  const log = useApp((s) => s.log)
  const total = round(log.reduce(add, zero))
  return (
    <Screen title="Heute">
      <Card>
        <Text className="font-rounded text-[34px] text-ink">{kcal(total.kcal)}</Text>
        <Text className="text-[15px] text-ink-2">
          von {kcal(GOAL)} · Eiweiß {total.protein} g
        </Text>
      </Card>
      <Caption>Gegessen</Caption>
      {log.length === 0 ? <Text className="px-1 text-[15px] text-ink-2">Noch nichts geloggt.</Text> : null}
      {log.map((entry) => (
        <Row key={entry.id} title={entry.name} sub={entry.slot} value={kcal(entry.kcal)} />
      ))}
    </Screen>
  )
}
