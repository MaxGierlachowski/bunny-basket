import { useState } from 'react'
import { Text } from 'react-native'
import { PROVIDERS, type AiProvider } from '@shared/buddy.ts'
import { Bunny } from '@/components/Bunny'
import { ProviderPicker } from '@/components/ProviderPicker'
import { Button, Page, TextField } from '@/components/ui'
import { saveAiKey, useSettings } from '@/store/settings'

/** The person's own AI key (OpenAI, Anthropic, Gemini, Mistral or any OpenAI compatible address). Secure store of this phone only. */
export default function AiSettings() {
  const ai = useSettings((s) => s.ai)
  const set = useSettings((s) => s.set)
  const [provider, setProvider] = useState<AiProvider>(ai.provider ?? 'openai')
  const [key, setKey] = useState('')
  const [model, setModel] = useState(ai.model ?? '')
  const [baseUrl, setBaseUrl] = useState(ai.baseUrl ?? '')
  const [saved, setSaved] = useState(false)
  const info = PROVIDERS[provider]
  const changed = provider !== (ai.provider ?? 'openai')

  const save = async () => {
    set({ ai: { ...ai, provider, model: model.trim() || undefined, baseUrl: provider === 'custom' ? baseUrl.trim() || undefined : undefined } })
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
      <Text className="px-1 text-[13px] font-semibold text-ink-2">Anbieter</Text>
      <ProviderPicker
        value={provider}
        onChange={(p) => {
          setProvider(p)
          setModel('')
          setSaved(false)
        }}
      />
      <TextField
        label={ai.connected && !changed ? 'Schlüssel (gespeichert)' : `${info.label} Schlüssel`}
        value={key}
        onChangeText={setKey}
        placeholder={ai.connected && !changed ? '••••••••••••' : info.keyHint || 'Schlüssel'}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      <TextField label="Modell" value={model} onChangeText={setModel} placeholder={info.model || 'Name des Modells'} autoCapitalize="none" autoCorrect={false} />
      {provider === 'custom' ? (
        <TextField label="Adresse (OpenAI kompatibel)" value={baseUrl} onChangeText={setBaseUrl} placeholder="https://..." autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      ) : null}
      {provider !== 'openai' ? <Text className="px-1 text-[13px] text-ink-2">Die Spracheingabe braucht einen OpenAI Schlüssel, alles andere geht auch mit {info.label}.</Text> : null}
      <Button label={saved ? 'Gespeichert' : 'Speichern'} onPress={save} disabled={changed && !key.trim()} />
      {ai.connected ? <Button label="Schlüssel entfernen" variant="plain" onPress={() => saveAiKey(null)} /> : null}
    </Page>
  )
}
