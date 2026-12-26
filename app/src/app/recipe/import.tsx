import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { Bunny } from '@/components/Bunny'
import { Button, Card, Group, ListRow, Sheet, SheetHeader, TextField } from '@/components/ui'
import { api, errorText } from '@/lib/api'
import type { ImportedRecipe } from '@shared/ingredients.ts'
import { saveImported } from '@/lib/actions'
import { useFoods } from '@/store'
import { t } from '@/lib/i18n'

/** Rezept aus Link: the server reads the recipe on the page, the person checks it before saving. */
export default function ImportRecipe() {
  const foods = useFoods()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState<ImportedRecipe | null>(null)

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
      setDraft(await api<ImportedRecipe>('/api/recipes/import', { method: 'POST', body: { url: url.trim() } }))
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const save = () => {
    if (!draft) return
    const id = saveImported(draft, foods, 'link')
    router.replace({ pathname: '/recipe/edit', params: { id } })
  }

  return (
    <Sheet>
      <SheetHeader title={t('Rezept importieren')} left={{ label: t('Abbrechen'), onPress: router.back }} right={draft ? { label: t('Prüfen'), onPress: save } : undefined} />
      {!draft ? (
        <>
          <View className="items-center py-4">
            <Bunny pose="chef" size={120} />
          </View>
          <Text className="px-1 text-[15px] text-ink-2">{t('Link von Chefkoch, Ichkoche, GuteKueche oder einer anderen Rezeptseite einfügen.')}</Text>
          <TextField value={url} onChangeText={setUrl} placeholder="https://..." autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Button label={t('Rezept holen')} onPress={load} loading={busy} disabled={!url.trim().startsWith('https://')} />
          {error ? <Text className="px-1 text-[15px] text-danger">{error}</Text> : null}
        </>
      ) : (
        <>
          <Card className="gap-1">
            <Text className="text-[22px] font-bold text-ink">{draft.name}</Text>
            <Text className="text-[13px] text-ink-2">
              {t('{n} Portionen', { n: draft.servings })}{draft.minutes ? ` · ${draft.minutes} min` : ''} · {new URL(draft.source).hostname}
            </Text>
          </Card>
          <Text className="px-1 text-[15px] font-semibold text-ink">{t('{n} Zutaten', { n: draft.items.length })}</Text>
          <Group>
            {draft.items.map((item, i) => (
              <ListRow key={i} title={item.text} value={item.grams ? `${item.grams} g` : t('Menge offen')} />
            ))}
          </Group>
          <Text className="px-1 text-[13px] text-ink-2">{t('Zutaten werden mit der Lebensmitteldatenbank verknüpft. Was fehlt, kannst du im nächsten Schritt ergänzen.')}</Text>
          <Button label={t('Übernehmen und prüfen')} onPress={save} />
        </>
      )}
    </Sheet>
  )
}
