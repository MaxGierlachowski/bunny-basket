import { router } from 'expo-router'
import { ChevronLeft } from 'lucide-react-native'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { STORES, type StoreId } from '@shared/aisles.ts'
import { PROVIDERS, type AiProvider } from '@shared/buddy.ts'
import type { Profile } from '@shared/types.ts'
import { GoalEditor } from '@/components/GoalEditor'
import { ProviderPicker } from '@/components/ProviderPicker'
import { Bunny, type BunnyPose } from '@/components/Bunny'
import { Button, Card, Chip, KeyboardSafe, TextField } from '@/components/ui'
import { saveConnection, useConnection } from '@/lib/account'
import { track } from '@/lib/analytics'
import { api, errorText } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { number } from '@/lib/format'
import { connectHealth, healthName } from '@/lib/health'
import { syncNow } from '@/lib/sync'
import { DEFAULT_PROFILE, useApp, useHousehold } from '@/store'
import { useSettings } from '@/store/settings'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

const STEPS = ['willkommen', 'name', 'haushalt', 'ziel', 'supermarkt', 'ki', 'gesundheit', 'fertig'] as const
type Step = (typeof STEPS)[number]
/** Step names in the analytics funnel (docs/analytics.md). */
const FUNNEL: Record<Step, string> = { willkommen: 'welcome', name: 'name', haushalt: 'household', ziel: 'goal', supermarkt: 'store', ki: 'ai', gesundheit: 'health', fertig: 'done' }

function Frame({ step, title, text, pose, children, next, nextLabel = t('Weiter'), canSkip }: { step: Step; title: string; text?: string; pose?: BunnyPose; children?: ReactNode; next: () => void; nextLabel?: string; canSkip?: boolean }) {
  const insets = useSafeAreaInsets()
  const c = useThemeColors()
  const index = STEPS.indexOf(step)
  const setStep = useContext(StepContext)
  const back = () => setStep(STEPS[Math.max(index - 1, 0)])
  return (
    <KeyboardSafe className="bg-ground">
      <View className="flex-row items-center gap-3 px-4" style={{ paddingTop: insets.top + 8 }}>
        {index > 0 ? (
          <Pressable onPress={back} accessibilityLabel={t('Zurück')} className="size-9 items-center justify-center rounded-full border border-line bg-surface">
            <ChevronLeft size={18} color={c.ink} />
          </Pressable>
        ) : (
          <View className="size-9" />
        )}
        <View className="flex-1 flex-row gap-1.5">
          {STEPS.map((s, i) => (
            <View key={s} className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-primary' : 'bg-line'}`} />
          ))}
        </View>
        {canSkip ? (
          <Pressable onPress={next} hitSlop={8}>
            <Text className="text-[17px] text-primary">{t('Überspringen')}</Text>
          </Pressable>
        ) : null}
      </View>
      <ScrollView contentContainerClassName="gap-4 px-6 pt-8" keyboardShouldPersistTaps="handled">
        {pose ? (
          <View className="items-center pb-2">
            <Bunny pose={pose} size={160} />
          </View>
        ) : null}
        <Text accessibilityRole="header" className="text-[30px] font-bold text-ink">
          {title}
        </Text>
        {text ? <Text className="text-[17px] leading-6 text-ink-2">{text}</Text> : null}
        {children}
      </ScrollView>
      <View className="px-4 pt-2" style={{ paddingBottom: insets.bottom + 16 }}>
        <Button label={nextLabel} onPress={next} />
      </View>
    </KeyboardSafe>
  )
}

const StepContext = createContext<(step: Step) => void>(() => undefined)

export default function Onboarding() {
  const { claims } = useAuth()
  const [step, setStep] = useState<Step>('willkommen')
  const go = (s: Step) => () => setStep(s)
  const put = useApp((s) => s.put)
  const existing = useApp((s) => s.profile.me)
  const [draft, setProfile] = useState<Profile | null>(null)
  useEffect(() => track('onboarding_step', { step: FUNNEL[step] }), [step])
  // An existing account (second phone, reinstall) brings its profile along with the first sync.
  const profile = draft ?? (existing && !existing.deleted ? existing : { ...DEFAULT_PROFILE, name: claims?.name ?? '' })

  const finish = () => {
    put('profile', profile)
    if (profile.name) api('/api/me', { method: 'POST', body: { name: profile.name } }).catch(() => undefined)
    const { health } = useSettings.getState()
    track('onboarding_completed', { ai: !!useApp.getState().ai?.buddy, health })
    useSettings.getState().set({ onboarded: true })
    router.replace('/')
  }

  return <StepContext.Provider value={setStep}>{content()}</StepContext.Provider>

  function content() {
  switch (step) {
    case 'willkommen':
      return (
        <Frame step={step} pose="buddy" title={t('Schön, dass ihr da seid!')} text={t('Bunny Basket hilft euch beim Planen, Kochen, Einkaufen und Tracken. Ein paar kurze Fragen, dann geht\'s los.')} next={go('name')} nextLabel={t('Los geht\'s')} />
      )
    case 'name':
      return (
        <Frame step={step} pose="happy" title={t('Wie heißt du?')} text={t('So sieht dich dein Haushalt in der App.')} next={go('haushalt')}>
          <TextField value={profile.name} onChangeText={(name) => setProfile({ ...profile, name })} placeholder={t('Dein Name')} autoFocus autoComplete="name" maxLength={40} />
        </Frame>
      )
    case 'haushalt':
      return <HouseholdStep next={go('ziel')} />
    case 'ziel':
      return <GoalStep profile={profile} onChange={setProfile} next={go('supermarkt')} />
    case 'supermarkt':
      return <StoreStep next={go('ki')} />
    case 'ki':
      return <AiStep next={go('gesundheit')} />
    case 'gesundheit':
      return (
        <Frame step={step} pose="happy" title={`${healthName} verbinden`} text={`Bunny Basket kann gegessene Kalorien und Makros in ${healthName} eintragen. Getränke und Wasser bleiben bei Bunny Sip.`} next={go('fertig')} canSkip>
          <Button
            label={t('Verbinden')}
            variant="soft"
            onPress={async () => {
              if (await connectHealth()) useSettings.getState().set({ health: true })
              setStep('fertig')
            }}
          />
        </Frame>
      )
    case 'fertig':
      return <Frame step={step} pose="celebrating" title={t('Alles bereit!')} text={`Dein Tagesziel: ${number(profile.goalKcal)} kcal. Leg los mit eurem ersten Wochenplan oder dem Einkauf.`} next={finish} nextLabel={t('Zur App')} />
  }
  }
}

function HouseholdStep({ next }: { next: () => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const join = async () => {
    setBusy(true)
    setMessage('')
    try {
      await api('/api/household/join', { method: 'POST', body: { code } })
      track('household_joined', { source: 'onboarding' })
      await syncNow()
      next()
    } catch (e) {
      setMessage(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Frame step="haushalt" pose="basket" title={t('Kocht ihr zu zweit?')} text={t('Rezepte, Plan und Einkaufsliste teilt ihr im Haushalt. Kalorien und Ziele bleiben bei jeder Person.')} next={next} nextLabel={t('Neuen Haushalt starten')}>
      <Card className="gap-3">
        <Text className="text-[15px] font-semibold text-ink">Einladungscode bekommen?</Text>
        <TextField value={code} onChangeText={setCode} placeholder={t('z.B. K7Q2MX')} autoCapitalize="characters" maxLength={12} />
        <Button label={t('Haushalt beitreten')} variant="soft" onPress={join} loading={busy} disabled={code.trim().length < 4} />
        {message ? <Text className="text-[15px] text-danger">{message}</Text> : null}
      </Card>
      <Text className="text-[13px] text-ink-2">{t('Einladen kannst du später jederzeit in den Einstellungen.')}</Text>
    </Frame>
  )
}

function GoalStep({ profile, onChange, next }: { profile: Profile; onChange: (p: Profile) => void; next: () => void }) {
  return (
    <Frame step="ziel" title={t('Dein Kalorienziel')} text={t('Nur für dich sichtbar. Du kannst es jederzeit ändern.')} next={next}>
      <GoalEditor profile={profile} onChange={onChange} />
    </Frame>
  )
}

function StoreStep({ next }: { next: () => void }) {
  const household = useHousehold()
  const put = useApp((s) => s.put)
  return (
    <Frame step="supermarkt" title={t('Euer Supermarkt')} text={t('Die Liste sortiert sich nach dem Weg durch den Markt. Beim Einkaufen lernt sie eure Filiale kennen.')} next={next}>
      <View className="flex-row flex-wrap gap-2">
        {(Object.keys(STORES) as StoreId[]).map((id) => (
          <Chip key={id} label={STORES[id].name} selected={household.store === id} onPress={() => put('household', { id: 'settings', store: id })} />
        ))}
      </View>
    </Frame>
  )
}

function AiStep({ next }: { next: () => void }) {
  const [key, setKey] = useState('')
  const [provider, setProvider] = useState<AiProvider>('openai')
  const [message, setMessage] = useState('')
  // A second phone or a reinstall: the account brings its key along.
  const saved = useConnection('buddy')
  return (
    <Frame
      step="ki"
      pose="buddy"
      title={t('KI Helfer (optional)')}
      text={t('Mit einem eigenen Schlüssel (OpenAI, Anthropic, Gemini oder Mistral) schätzt Buddy Fotos, plant mit euch und beantwortet Fragen. Der Schlüssel wird verschlüsselt mit deinem Konto auf unserem Server gespeichert, technisch könnte der Betreiber ihn entschlüsseln.')}
      next={async () => {
        if (key.trim()) {
          try {
            await saveConnection('buddy', { provider, key: key.trim() })
          } catch (e) {
            return setMessage(errorText(e))
          }
        }
        next()
      }}
      canSkip
    >
      {saved ? <Text className="text-[15px] text-ink-2">{t('Buddy ist mit deinem Konto schon verbunden ({provider}).', { provider: PROVIDERS[saved.provider].label })}</Text> : null}
      <ProviderPicker value={provider} onChange={setProvider} />
      <TextField value={key} onChangeText={setKey} placeholder={PROVIDERS[provider].keyHint || t('Schlüssel')} autoCapitalize="none" autoCorrect={false} secureTextEntry />
      {message ? <Text className="text-[15px] text-danger">{message}</Text> : null}
    </Frame>
  )
}
