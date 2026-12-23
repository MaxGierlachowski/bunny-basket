import { CameraView, useCameraPermissions } from 'expo-camera'
import { router, useLocalSearchParams } from 'expo-router'
import { X } from 'lucide-react-native'
import { useRef, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Food, MealSlot } from '@shared/types.ts'
import { Button, IconButton } from '@/components/ui'
import { ApiError, api, errorText } from '@/lib/api'
import { addToList, rememberFood } from '@/lib/actions'
import { track } from '@/lib/analytics'
import { deliverFood } from '@/lib/pick'
import { alive, useApp } from '@/store'
import { t } from '@/lib/i18n'

/** Barcode scanner. mode=log opens the amount sheet, pick hands it back (recipe, Mahlzeit), otherwise it goes on the list. */
export default function Scan() {
  const { mode, slot } = useLocalSearchParams<{ mode?: 'log' | 'pick'; slot?: MealSlot }>()
  const [unknown, setUnknown] = useState<string | null>(null)
  const insets = useSafeAreaInsets()
  const [permission, requestPermission] = useCameraPermissions()
  const [status, setStatus] = useState<string | null>(null)
  const busy = useRef(false)

  const onCode = async (code: string) => {
    if (busy.current) return
    busy.current = true
    setStatus(t('Suche Produkt …'))
    setUnknown(null)
    try {
      // Own products with this barcode first, then Open Food Facts.
      const known = alive(useApp.getState().food).filter((f) => f.barcode === code)
      // A corrected own product wins over the Open Food Facts one remembered earlier.
      const food = known.find((f) => f.source === 'own') ?? known[0] ?? (await api<Food>(`/api/products/barcode/${code}`))
      rememberFood(food)
      if (mode === 'log') return router.replace({ pathname: '/log/food', params: { id: food.id, slot } })
      if (mode === 'pick') {
        deliverFood(food)
        return router.back()
      }
      addToList([{ foodId: food.id, name: food.name, department: food.department }])
      track('list_item_added', { source: 'scan' })
      setStatus(`${food.name} ist auf der Liste`)
    } catch (error) {
      const notFound = error instanceof ApiError && error.status === 404
      setStatus(notFound ? t('Dieses Produkt kennen wir noch nicht.') : errorText(error))
      if (notFound) setUnknown(code)
    }
    setTimeout(() => (busy.current = false), 1500)
  }

  if (!permission) return <View className="flex-1 bg-black" />
  if (!permission.granted)
    return (
      <View className="flex-1 justify-center gap-4 bg-ground p-6">
        <Text className="text-center text-[22px] font-bold text-ink">{t('Kamera für den Scanner')}</Text>
        <Text className="text-center text-[15px] text-ink-2">{t('Damit Barcodes erkannt werden, braucht Bunny Basket Zugriff auf die Kamera.')}</Text>
        <Button label={t('Kamera erlauben')} onPress={requestPermission} />
        <Button label={t('Abbrechen')} variant="plain" onPress={router.back} />
      </View>
    )

  return (
    <View className="flex-1 bg-black">
      <CameraView
        style={{ flex: 1 }}
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
        onBarcodeScanned={({ data }) => onCode(data)}
      />
      <View className="absolute inset-x-0 items-end px-4" style={{ top: insets.top + 8 }}>
        <IconButton icon={X} label={t('Schließen')} tone="dark" onPress={router.back} />
      </View>
      <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <View className="h-44 w-72 rounded-3xl border-4 border-white/90" />
      </View>
      <View className="absolute inset-x-4 items-center gap-3 rounded-card bg-black/70 p-4" style={{ bottom: insets.bottom + 16 }}>
        {status?.endsWith('…') ? <ActivityIndicator color="white" /> : null}
        <Text className="text-center text-[15px] text-white">{status ?? t('Halte den Barcode in den Rahmen')}</Text>
        {unknown ? (
          <Button small label={t('Selbst anlegen')} onPress={() => router.replace({ pathname: '/food/new', params: { barcode: unknown, mode: mode ?? 'list', slot } })} />
        ) : null}
        {mode !== 'log' && mode !== 'pick' && status && !status.endsWith('…') ? <Button small variant="soft" label={t('Fertig')} onPress={router.back} /> : null}
      </View>
    </View>
  )
}
