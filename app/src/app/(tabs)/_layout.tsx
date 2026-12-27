import { NativeTabs } from 'expo-router/native-tabs'
import { Platform, View } from 'react-native'
import { UpdateBanner, useUpdateBannerSpace } from '@/components/UpdateBanner'
import { useRows } from '@/store'
import { useThemeColors } from '@/theme/colors'
import { t } from '@/lib/i18n'

/** Four tabs as in the design: Heute, Plan, Rezepte, Liste (Liquid Glass on iOS, Material 3 on Android). */
export default function TabsLayout() {
  const colors = useThemeColors()
  const open = useRows('list').filter((i) => !i.done).length
  const content = { backgroundColor: colors.ground, paddingBottom: useUpdateBannerSpace() }
  return (
    <View style={{ flex: 1 }}>
      <NativeTabs tintColor={colors.primary} labelVisibilityMode="labeled" backgroundColor={Platform.OS === 'android' ? colors.surface : undefined} indicatorColor={colors.primarySoft}>
        <NativeTabs.Trigger name="index" contentStyle={content}>
          <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="sunny" />
          <NativeTabs.Trigger.Label>{t('Heute')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="plan" contentStyle={content}>
          <NativeTabs.Trigger.Icon sf={{ default: 'calendar', selected: 'calendar' }} md="calendar_month" />
          <NativeTabs.Trigger.Label>{t('Plan')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="rezepte" contentStyle={content}>
          <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="menu_book" />
          <NativeTabs.Trigger.Label>{t('Rezepte')}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
        <NativeTabs.Trigger name="liste" contentStyle={content}>
          <NativeTabs.Trigger.Icon sf={{ default: 'basket', selected: 'basket.fill' }} md="shopping_basket" />
          <NativeTabs.Trigger.Label>{t('Liste')}</NativeTabs.Trigger.Label>
          {open > 0 ? <NativeTabs.Trigger.Badge>{String(open)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      </NativeTabs>
      <UpdateBanner />
    </View>
  )
}
