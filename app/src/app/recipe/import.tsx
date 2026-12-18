import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { Bunny } from '@/components/Bunny'
import { Button, Card, Group, ListRow, Sheet, SheetHeader, TextField } from '@/components/ui'
import { api, errorText } from '@/lib/api'
import { ingredientsFromLines, saveRecipe } from '@/lib/actions'
import { newId, useFoods } from '@/store'

type Imported = { name: string; servings: number; minutes?: number; image?: string; source: string; ingredients: string[]; steps: string[] }

/** Rezept aus Link: the server reads the recipe on the page, the person checks it before saving. */
export default function ImportRecipe() {
  const foods = useFoods()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<Imported | null>(null)

  // A link on the clipboard is probably what they want to import.
  useEffect(() => {
    Clipboard.getStringAsync()
      .then((text) => {
        if (/^https:\/\/\S+$/.test(text.trim())) setUrl(text.trim())
      })
      .catch(() => undefined)
  }, [])

  const load = async () => {
    setBusy(true)
    setError('')
    try {
      setDraft(await api<Imported>('/api/recipes/import', { method: 'POST', body: { url: url.trim() } }))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    if (!draft) return
    const id = newId()
    saveRecipe({ id, name: draft.name, servings: draft.servings, minutes: draft.minutes, source: draft.source, category: 'alltag', ingredients: ingredientsFromLines(draft.ingredients, foods), steps: draft.steps })
    router.replace({ pathname: '/recipe/edit', params: { id } })
  }

  return (
    <Sheet>
      <SheetHeader title="Rezept importieren" left={{ label: 'Abbrechen', onPress: router.back }} right={draft ? { label: 'Prüfen', onPress: save } : undefined} />
      {!draft ? (
        <>
          <View className="items-center py-4">
            <Bunny pose="chef" size={120} />
          </View>
          <Text className="px-1 text-[15px] text-ink-2">Link von Chefkoch, Ichkoche, GuteKueche oder einer anderen Rezeptseite einfügen.</Text>
          <TextField value={url} onChangeText={setUrl} placeholder="https://..." autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Button label="Rezept holen" onPress={load} loading={busy} disabled={!url.trim().startsWith('https://')} />
          {error ? <Text className="px-1 text-[15px] text-danger">{error}</Text> : null}
        </>
      ) : (
        <>
          <Card className="gap-1">
            <Text className="text-[22px] font-bold text-ink">{draft.name}</Text>
            <Text className="text-[13px] text-ink-2">
              {draft.servings} Portionen{draft.minutes ? ` · ${draft.minutes} Min` : ''} · {new URL(draft.source).hostname}
            </Text>
          </Card>
          <Text className="px-1 text-[15px] font-semibold text-ink">{draft.ingredients.length} Zutaten</Text>
          <Group>
            {draft.ingredients.map((line, i) => (
              <ListRow key={i} title={line} />
            ))}
          </Group>
          <Text className="px-1 text-[13px] text-ink-2">Zutaten werden mit dem Katalog verknüpft. Was fehlt, kannst du im nächsten Schritt ergänzen.</Text>
          <Button label="Übernehmen und prüfen" onPress={save} />
        </>
      )}
    </Sheet>
  )
}
