import { useEffect, useState } from 'react'
import { Text } from 'react-native'
import { PROVIDERS, type AiConnection, type AiProvider, type AiUse } from '@shared/buddy.ts'
import type { PhotoMode } from '@shared/prefs.ts'
import { Bunny } from '@/components/Bunny'
import { ProviderPicker } from '@/components/ProviderPicker'
import { Button, Card, Page, Segmented, TextField } from '@/components/ui'
import { KEY_QUESTION, refreshAi, removeConnection, saveConnection, uploadWithFeedback, useConnection, useLocalKey } from '@/lib/account'
import { errorText } from '@/lib/api'
import { useApp } from '@/store'
import { setPref, usePref } from '@/store/prefs'
import { t } from '@/lib/i18n'

/** The account's AI connections: one for Buddy, optionally a second (often smaller and faster) model just for photos. */
export default function AiSettingsScreen() {
  const photoMode = usePref('photoMode')
  const available = useApp((s) => s.ai?.available ?? true)
  const localBuddy = useLocalKey('buddy')
  const localPhotos = useLocalKey('photos')
  useEffect(() => void refreshAi().catch(() => undefined), [])

  return (
    <Page title={t('Buddy und KI')}>
      <Bunny pose="buddy" size={110} />
      <Text className="px-1 text-[15px] text-ink-2">
        {t('Mit deinem eigenen Schlüssel plant Buddy mit euch, schätzt Essen und hört zu. Der Schlüssel wird verschlüsselt mit deinem Konto auf unserem Server gespeichert und geht auf all deinen Geräten. Die App zeigt nur die letzten vier Zeichen. Technisch könnte der Betreiber des Servers ihn entschlüsseln.')}
      </Text>
      {!available ? <Text className="px-1 text-[15px] text-danger">{t('Dieser Server kann gerade keine KI-Schlüssel speichern.')}</Text> : null}
      {localBuddy || localPhotos ? <LocalKeyCard /> : null}
      <Connection use="buddy" voiceHint />

      <Text className="px-1 pt-4 text-[17px] font-bold text-ink">{t('Fotos erkennen')}</Text>
      <Segmented<PhotoMode>
        options={[
          { value: 'device', label: t('Auf dem Handy') },
          { value: 'same', label: t('Wie Buddy') },
          { value: 'api', label: t('Eigenes Modell') },
        ]}
        value={photoMode}
        onChange={(mode) => setPref('photoMode', mode)}
      />
      <Text className="px-1 text-[13px] text-ink-2">
        {photoMode === 'device'
          ? t('Das Handy liest Nährwerttabellen und schätzt Gerichte selbst (Gemini Nano auf Android, Apple Intelligence auf iPhone), ohne Schlüssel und ohne dass das Foto das Handy verlässt. Nicht jedes Handy hat so ein Modell.')
          : photoMode === 'same'
            ? t('Fotos gehen an das Modell von Buddy. Es muss Bilder verstehen (zum Beispiel gpt-5-mini oder Gemini).')
            : t('Ein eigenes Modell nur für Fotos, zum Beispiel ein kleines, schnelles mit Bildverständnis.')}
      </Text>
      {photoMode === 'api' ? <Connection use="photos" /> : null}
    </Page>
  )
}

/** A key of an older version that is still only on this phone. */
function LocalKeyCard() {
  const [busy, setBusy] = useState(false)
  return (
    <Card className="gap-3">
      <Text className="text-[17px] font-bold text-ink">{KEY_QUESTION.title}</Text>
      <Text className="text-[15px] text-ink-2">{KEY_QUESTION.body}</Text>
      <Button
        label={t('Schlüssel im Konto speichern')}
        loading={busy}
        onPress={async () => {
          setBusy(true)
          await uploadWithFeedback()
          setBusy(false)
        }}
      />
    </Card>
  )
}

const keyLabel = (saved: AiConnection | null, sameTarget: boolean, provider: AiProvider) => {
  if (!saved || !sameTarget) return t('{provider} Schlüssel', { provider: PROVIDERS[provider].label })
  return saved.usable ? t('Schlüssel gespeichert, endet auf {hint}', { hint: saved.hint }) : t('Gespeicherter Schlüssel nicht lesbar, bitte neu eingeben')
}

/**
 * Starts the form again when the connection arrives from the server or changes on another phone, or after a save
 * changed it. The confirmation lives here, so it survives that new start.
 */
function Connection({ use, voiceHint }: { use: AiUse; voiceHint?: boolean }) {
  const saved = useConnection(use)
  const [done, setDone] = useState(false)
  return <ConnectionForm key={[saved?.provider, saved?.baseUrl, saved?.model].join('|')} use={use} saved={saved} voiceHint={voiceHint} done={done} setDone={setDone} />
}

/**
 * Provider, model and address of one connection. The key is only sent when typed; the server requires it again for
 * another provider or address, so a stored key never goes anywhere else.
 */
type FormProps = { use: AiUse; saved: AiConnection | null; voiceHint?: boolean; done: boolean; setDone: (done: boolean) => void }

function ConnectionForm({ use, saved, voiceHint, done, setDone }: FormProps) {
  const [provider, setProvider] = useState<AiProvider>(saved?.provider ?? 'openai')
  const [key, setKey] = useState('')
  const [model, setModel] = useState(saved?.model ?? '')
  const [baseUrl, setBaseUrl] = useState(saved?.baseUrl ?? '')
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({})
  const info = PROVIDERS[provider]
  const address = provider === 'custom' ? baseUrl.trim().replace(/\/+$/, '') || undefined : undefined
  const sameTarget = !!saved && saved.provider === provider && (saved.baseUrl ?? undefined) === address
  const needsKey = !sameTarget || !saved?.usable

  const save = async () => {
    setState({ busy: true })
    setDone(false)
    try {
      await saveConnection(use, { provider, model: model.trim() || undefined, baseUrl: address, key: key.trim() || undefined })
      setKey('')
      setState({})
      setDone(true)
    } catch (e) {
      setState({ error: errorText(e) })
    }
  }

  const remove = async () => {
    try {
      await removeConnection(use)
      setState({})
      setDone(false)
    } catch (e) {
      setState({ error: errorText(e) })
    }
  }

  return (
    <>
      <Text className="px-1 text-[13px] font-semibold text-ink-2">{t('Anbieter')}</Text>
      <ProviderPicker
        value={provider}
        onChange={(p) => {
          setProvider(p)
          setModel('')
          setState({})
          setDone(false)
        }}
      />
      <TextField
        label={keyLabel(saved, sameTarget, provider)}
        value={key}
        onChangeText={setKey}
        placeholder={sameTarget && saved?.usable ? `••••••••${saved.hint}` : info.keyHint || t('Schlüssel')}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
      />
      <TextField label={t('Modell')} value={model} onChangeText={setModel} placeholder={info.model || t('Name des Modells')} autoCapitalize="none" autoCorrect={false} />
      {provider === 'custom' ? (
        <TextField label={t('Adresse (OpenAI kompatibel)')} value={baseUrl} onChangeText={setBaseUrl} placeholder="https://..." autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      ) : null}
      {saved && !sameTarget ? <Text className="px-1 text-[13px] text-ink-2">{t('Für einen anderen Anbieter oder eine andere Adresse gib den Schlüssel neu ein.')}</Text> : null}
      {voiceHint && provider !== 'openai' ? <Text className="px-1 text-[13px] text-ink-2">{t('Die Spracheingabe braucht einen OpenAI Schlüssel, alles andere geht auch mit {provider}.', { provider: info.label })}</Text> : null}
      {state.error ? <Text className="px-1 text-[15px] text-danger">{state.error}</Text> : null}
      <Button label={done ? t('Gespeichert') : t('Speichern')} onPress={save} loading={state.busy} disabled={needsKey && !key.trim()} />
      {saved ? <Button label={t('Schlüssel entfernen')} variant="plain" onPress={remove} /> : null}
    </>
  )
}
