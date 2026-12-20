import { useState } from 'react'
import { Text } from 'react-native'
import { PROVIDERS, type AiProvider, type AiSettings } from '@shared/buddy.ts'
import { Bunny } from '@/components/Bunny'
import { ProviderPicker } from '@/components/ProviderPicker'
import { Button, Page, Segmented, TextField } from '@/components/ui'
import { saveAiKey, saveVisionKey, useSettings, type VisionMode } from '@/store/settings'

type Model = Omit<AiSettings, 'key'> & { connected: boolean }

/** The person's own AI keys: one for Buddy, optionally a second (often smaller and faster) model just for photos. */
export default function AiSettingsScreen() {
  const ai = useSettings((s) => s.ai)
  const vision = useSettings((s) => s.vision)
  const set = useSettings((s) => s.set)

  return (
    <Page title="Buddy und KI">
      <Bunny pose="buddy" size={110} />
      <Text className="px-1 text-[15px] text-ink-2">
        Mit deinem eigenen Schlüssel plant Buddy mit euch, schätzt Essen und hört zu. Schlüssel bleiben auf diesem Handy und werden bei jeder Anfrage nur durchgereicht, nie gespeichert.
      </Text>
      <ModelForm model={ai} onSave={(m) => set({ ai: { ...ai, ...m } })} saveKey={saveAiKey} voiceHint />

      <Text className="px-1 pt-4 text-[17px] font-bold text-ink">Fotos erkennen</Text>
      <Segmented<VisionMode>
        options={[
          { value: 'device', label: 'Auf dem Handy' },
          { value: 'same', label: 'Wie Buddy' },
          { value: 'api', label: 'Eigenes Modell' },
        ]}
        value={vision.mode}
        onChange={(mode) => set({ vision: { ...vision, mode } })}
      />
      <Text className="px-1 text-[13px] text-ink-2">
        {vision.mode === 'device'
          ? 'Das Handy liest Nährwerttabellen und schätzt Gerichte selbst (Gemini Nano auf Android, Apple Intelligence auf iPhone), ohne Schlüssel und ohne dass das Foto das Handy verlässt. Nicht jedes Handy hat so ein Modell.'
          : vision.mode === 'same'
            ? 'Fotos gehen an das Modell von Buddy. Es muss Bilder verstehen (zum Beispiel gpt-5-mini oder Gemini).'
            : 'Ein eigenes Modell nur für Fotos, zum Beispiel ein kleines, schnelles mit Bildverständnis.'}
      </Text>
      {vision.mode === 'api' ? <ModelForm model={vision} onSave={(m) => set({ vision: { ...vision, ...m } })} saveKey={saveVisionKey} /> : null}
    </Page>
  )
}

function ModelForm({ model: saved, onSave, saveKey, voiceHint }: { model: Model; onSave: (m: Omit<AiSettings, 'key'>) => void; saveKey: (key: string | null) => Promise<void>; voiceHint?: boolean }) {
  const [provider, setProvider] = useState<AiProvider>(saved.provider ?? 'openai')
  const [key, setKey] = useState('')
  const [model, setModel] = useState(saved.model ?? '')
  const [baseUrl, setBaseUrl] = useState(saved.baseUrl ?? '')
  const [done, setDone] = useState(false)
  const info = PROVIDERS[provider]
  const changed = provider !== (saved.provider ?? 'openai')

  const save = async () => {
    onSave({ provider, model: model.trim() || undefined, baseUrl: provider === 'custom' ? baseUrl.trim() || undefined : undefined })
    if (key.trim()) await saveKey(key.trim())
    setKey('')
    setDone(true)
  }

  return (
    <>
      <Text className="px-1 text-[13px] font-semibold text-ink-2">Anbieter</Text>
      <ProviderPicker
        value={provider}
        onChange={(p) => {
          setProvider(p)
          setModel('')
          setDone(false)
        }}
      />
      <TextField
        label={saved.connected && !changed ? 'Schlüssel (gespeichert)' : `${info.label} Schlüssel`}
        value={key}
        onChangeText={setKey}
        placeholder={saved.connected && !changed ? '••••••••••••' : info.keyHint || 'Schlüssel'}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      <TextField label="Modell" value={model} onChangeText={setModel} placeholder={info.model || 'Name des Modells'} autoCapitalize="none" autoCorrect={false} />
      {provider === 'custom' ? (
        <TextField label="Adresse (OpenAI kompatibel)" value={baseUrl} onChangeText={setBaseUrl} placeholder="https://..." autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      ) : null}
      {voiceHint && provider !== 'openai' ? <Text className="px-1 text-[13px] text-ink-2">Die Spracheingabe braucht einen OpenAI Schlüssel, alles andere geht auch mit {info.label}.</Text> : null}
      <Button label={done ? 'Gespeichert' : 'Speichern'} onPress={save} disabled={changed && !key.trim()} />
      {saved.connected ? <Button label="Schlüssel entfernen" variant="plain" onPress={() => saveKey(null)} /> : null}
    </>
  )
}
