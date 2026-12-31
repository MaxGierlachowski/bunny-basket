import { Image } from 'expo-image'
import { router } from 'expo-router'
import { ArrowRight, Check, ChevronDown, ChevronUp, ExternalLink, RotateCcw } from 'lucide-react-native'
import { useState } from 'react'
import { Linking, Pressable, ScrollView, Text, View } from 'react-native'
import type { BuddyPart } from '@shared/buddy.ts'
import { DishTile } from '../Dish'
import { Button, Card } from '../ui'
import { confirmAction, undoAction } from '@/lib/buddyChat'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { useRecipes } from '@/store'
import { useThemeColors } from '@/theme/colors'

const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function Recipes({ ids }: { ids: string[] }) {
  const recipes = useRecipes()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      {ids.flatMap((id) => {
        const recipe = recipes.get(id)
        if (!recipe) return []
        return (
          <Pressable key={id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id } })} className="w-40 gap-2 rounded-card bg-surface p-3 active:opacity-75">
            <DishTile recipe={recipe} size={56} />
            <Text className="text-[15px] font-semibold text-ink" numberOfLines={2}>
              {recipe.name}
            </Text>
            {recipe.minutes ? <Text className="text-[13px] text-ink-2">{recipe.minutes} min</Text> : null}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

/** Sources of a web search as links, with the site each goes to. */
function Sources({ part }: { part: Extract<BuddyPart, { type: 'sources' }> }) {
  const c = useThemeColors()
  return (
    <View className="gap-1.5">
      <Text className="text-[13px] font-semibold text-ink-2">{t('Quellen')}</Text>
      {part.sources.map((s) => (
        <Pressable key={s.url} accessibilityRole="link" onPress={() => void Linking.openURL(s.url)} className="flex-row items-center gap-2 rounded-xl bg-surface px-3 py-2 active:opacity-70">
          <ExternalLink size={16} color={c.primary} />
          <View className="flex-1">
            <Text className="text-[14px] text-ink" numberOfLines={1}>{s.title}</Text>
            <Text className="text-[12px] text-ink-2" numberOfLines={1}>{host(s.url)}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  )
}

/** Something Buddy did at once, with undo. */
function Action({ part }: { part: Extract<BuddyPart, { type: 'action' }> }) {
  const c = useThemeColors()
  const [busy, setBusy] = useState(false)
  const undone = part.state === 'undone'
  return (
    <View className="flex-row items-center gap-3 rounded-xl bg-surface px-3 py-2">
      {undone ? <RotateCcw size={18} color={c.ink3} /> : <Check size={18} color={c.primary} />}
      <Text className={cn('flex-1 text-[14px]', undone ? 'text-ink-3 line-through' : 'text-ink')}>{part.label}</Text>
      {undone ? (
        <Text className="text-[13px] text-ink-3">{t('Rückgängig gemacht')}</Text>
      ) : (
        <Button
          small
          variant="soft"
          label={t('Rückgängig')}
          loading={busy}
          onPress={async () => {
            setBusy(true)
            await undoAction(part.id)
            setBusy(false)
          }}
        />
      )}
    </View>
  )
}

const CONFIRM_STATE = { done: 'Erledigt', declined: 'Abgelehnt', expired: 'Abgelaufen, frag Buddy nochmal', failed: 'Hat nicht geklappt' } as const

/** What a confirmation changes: old and new value, as the server worked them out from the stored change. */
function Details({ details }: { details: NonNullable<Extract<BuddyPart, { type: 'confirm' }>['details']> }) {
  const c = useThemeColors()
  return (
    <View className="gap-1.5">
      {details.map((d, i) => (
        <View key={i} className="gap-0.5">
          <Text className="text-[13px] text-ink-2">{d.label}</Text>
          <View className="flex-row flex-wrap items-center gap-1.5">
            {d.from !== undefined ? (
              <>
                <Text className="text-[15px] text-ink-2 line-through">{d.from}</Text>
                <ArrowRight size={14} color={c.ink3} />
              </>
            ) : null}
            {d.to !== undefined ? <Text className="text-[15px] font-semibold text-ink">{d.to}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  )
}

/** The full content of a recipe or meal from the web, folded away until the person wants to read it. */
function Preview({ text }: { text: string }) {
  const c = useThemeColors()
  const [open, setOpen] = useState(false)
  const Icon = open ? ChevronUp : ChevronDown
  return (
    <View className="gap-2">
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} className="flex-row items-center gap-1 self-start active:opacity-70">
        <Text className="text-[14px] font-semibold text-primary">{open ? t('Inhalt verbergen') : t('Inhalt zeigen')}</Text>
        <Icon size={16} color={c.primary} />
      </Pressable>
      {open ? (
        <Text className="rounded-xl bg-surface-2 px-3 py-2 text-[14px] leading-[20px] text-ink" selectable>
          {text}
        </Text>
      ) : null}
    </View>
  )
}

/** A change that waits for the person: confirm or decline; pictures are chosen from a preview. */
function Confirm({ part }: { part: Extract<BuddyPart, { type: 'confirm' }> }) {
  const [busy, setBusy] = useState(false)
  const [choice, setChoice] = useState<number | undefined>(part.images?.length === 1 ? 0 : undefined)
  // An expired one is refused by the server, which then marks it expired
  const pending = part.state === 'pending'
  const decide = async (approve: boolean) => {
    setBusy(true)
    await confirmAction(part.id, approve, part.images ? choice : undefined)
    setBusy(false)
  }
  return (
    <Card className="gap-3">
      <Text className="text-[15px] font-semibold text-ink">{part.label}</Text>
      {part.details?.length ? <Details details={part.details} /> : null}
      {part.preview ? <Preview text={part.preview} /> : null}
      {part.images ? (
        <View className="flex-row flex-wrap gap-2">
          {part.images.map((url, i) => (
            <Pressable
              key={url}
              disabled={!pending}
              onPress={() => setChoice(i)}
              accessibilityRole="radio"
              accessibilityState={{ selected: choice === i }}
              accessibilityLabel={t('Bild {n} von {host}', { n: i + 1, host: host(url) })}
              className={cn('overflow-hidden rounded-xl border-2', choice === i ? 'border-primary' : 'border-transparent')}
            >
              <Image source={url} style={{ width: 96, height: 72 }} contentFit="cover" />
              <Text className="px-1 py-0.5 text-[11px] text-ink-2" numberOfLines={1} style={{ width: 96 }}>{host(url)}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {pending ? (
        <View className="flex-row gap-2">
          <Button small label={part.images ? t('Dieses Bild nehmen') : t('Bestätigen')} loading={busy} disabled={!!part.images && choice === undefined} onPress={() => decide(true)} />
          <Button small variant="plain" label={t('Abbrechen')} disabled={busy} onPress={() => decide(false)} />
        </View>
      ) : (
        <Text className="text-[13px] text-ink-2">{part.state !== 'pending' && t(CONFIRM_STATE[part.state])}{part.result ? `: ${part.result}` : ''}</Text>
      )}
    </Card>
  )
}

export function Part({ part }: { part: BuddyPart }) {
  if (part.type === 'recipes') return <Recipes ids={part.recipeIds} />
  if (part.type === 'sources') return <Sources part={part} />
  if (part.type === 'action') return <Action part={part} />
  if (part.type === 'confirm') return <Confirm part={part} />
  return null
}
