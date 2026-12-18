import { DEFAULT_MODEL } from '@shared/buddy.ts'
import { useState } from 'react'
import { Text } from 'react-native'
import { Bunny } from '@/components/Bunny'
import { Button, Page, TextField } from '@/components/ui'
import { saveAiKey, useSettings } from '@/store/settings'

/** The person's own OpenAI compatible key. Kept in the secure store of this phone only. */
export default function AiSettings() {
  const ai = useSettings((s) => s.ai)
  const set = useSettings((s) => s.set)
  const [key, setKey] = useState('')
  const [model, setModel] = useState(ai.model ?? '')
  const [baseUrl, setBaseUrl] = useState(ai.baseUrl ?? '')
  const [saved, setSaved] = useState(false)

  const save = async () => {
    set({ ai: { ...ai, model: model.trim() || undefined, baseUrl: baseUrl.trim() || undefined } })
    if (key.trim()) await saveAiKey(key.trim())
    setKey('')
    setSaved(true)
  }

  return (
    <Page title="Buddy und KI">
      <Bunny pose="buddy" size={110} />
      <Text className="px-1 text-[15px] text-ink-2">
        Mit deinem eigenen Schlüssel schätzt Buddy Fotos, plant mit euch und hört zu. Der Schlüssel bleibt auf diesem Handy und wird bei jeder Anfrage nur durchgereicht, nie gespeichert.
      </Text>
      <TextField
        label={ai.connected ? 'Schlüssel (gespeichert)' : 'OpenAI Schlüssel'}
        value={key}
        onChangeText={setKey}
        placeholder={ai.connected ? '••••••••••••' : 'sk-...'}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      <TextField label="Modell" value={model} onChangeText={setModel} placeholder={DEFAULT_MODEL} autoCapitalize="none" autoCorrect={false} />
      <TextField label="Eigene Adresse (optional)" value={baseUrl} onChangeText={setBaseUrl} placeholder="https://api.openai.com/v1" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <Button label={saved ? 'Gespeichert' : 'Speichern'} onPress={save} />
      {ai.connected ? <Button label="Schlüssel entfernen" variant="plain" onPress={() => saveAiKey(null)} /> : null}
    </Page>
  )
}
