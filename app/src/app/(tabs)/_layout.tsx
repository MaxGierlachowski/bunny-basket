import { NativeTabs } from 'expo-router/native-tabs'
import { useThemeColors } from '@/theme/colors'

/** Four tabs as in the design: Heute, Plan, Rezepte, Liste (Liquid Glass on iOS, Material 3 on Android). */
export default function TabsLayout() {
  const colors = useThemeColors()
  const content = { backgroundColor: colors.ground }
  return (
    <NativeTabs tintColor={colors.primary} labelVisibilityMode="labeled">
      <NativeTabs.Trigger name="index" contentStyle={content}>
        <NativeTabs.Trigger.Icon sf={{ default: 'sun.max', selected: 'sun.max.fill' }} md="today" />
        <NativeTabs.Trigger.Label>Heute</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="plan" contentStyle={content}>
        <NativeTabs.Trigger.Icon sf={{ default: 'calendar', selected: 'calendar' }} md="calendar_month" />
        <NativeTabs.Trigger.Label>Plan</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="rezepte" contentStyle={content}>
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="menu_book" />
        <NativeTabs.Trigger.Label>Rezepte</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="liste" contentStyle={content}>
        <NativeTabs.Trigger.Icon sf={{ default: 'cart', selected: 'cart.fill' }} md="shopping_cart" />
        <NativeTabs.Trigger.Label>Liste</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  )
}
