import { View } from 'react-native'
import { PROVIDERS, type AiProvider } from '@shared/buddy.ts'
import { Chip } from './ui'

/** Which AI the person has a key for. */
export function ProviderPicker({ value, onChange }: { value: AiProvider; onChange: (provider: AiProvider) => void }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {(Object.keys(PROVIDERS) as AiProvider[]).map((p) => (
        <Chip key={p} label={PROVIDERS[p].label} selected={p === value} onPress={() => onChange(p)} />
      ))}
    </View>
  )
}
