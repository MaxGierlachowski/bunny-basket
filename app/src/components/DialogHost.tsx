import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { closeDialog, settled, useDialog, type DialogButton } from '@/lib/dialog'
import { cn } from '@/lib/utils'
import { t } from '@/lib/i18n'

/** Our dialog and action sheet: a card at the bottom, actions as full width buttons, cancel last. */
export function DialogHost() {
  const dialog = useDialog((s) => s.dialog)
  const insets = useSafeAreaInsets()
  if (!dialog) return null
  const outside = () => settled() && cancel && press(cancel)
  const actions = dialog.buttons.filter((b) => b.style !== 'cancel')
  const cancel = dialog.buttons.find((b) => b.style === 'cancel')
  const press = (button?: DialogButton) => {
    closeDialog()
    button?.onPress?.()
  }
  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => press(cancel)} statusBarTranslucent navigationBarTranslucent>
      <Pressable className="flex-1 justify-end bg-black/40 px-3" style={{ paddingBottom: insets.bottom + 12 }} onPress={outside} accessibilityLabel={t('Schließen')}>
        <Pressable className="gap-3 rounded-card bg-surface p-4" onPress={() => undefined}>
          <View className="gap-1 px-1 pb-1">
            <Text accessibilityRole="header" className="text-[20px] font-bold text-ink">
              {dialog.title}
            </Text>
            {dialog.message ? <Text className="text-[15px] text-ink-2">{dialog.message}</Text> : null}
          </View>
          {actions.map((b, i) => (
            <Pressable
              key={b.text}
              onPress={() => press(b)}
              accessibilityRole="button"
              className={cn('min-h-[50px] items-center justify-center rounded-button px-4 active:opacity-80', b.style === 'destructive' ? 'bg-surface-2' : i === 0 ? 'bg-primary' : 'bg-primary-soft')}
            >
              <Text className={cn('text-center text-[17px] font-semibold', b.style === 'destructive' ? 'text-danger' : i === 0 ? 'text-on-primary' : 'text-primary')}>{b.text}</Text>
            </Pressable>
          ))}
          {cancel ? (
            <Pressable onPress={() => press(cancel)} accessibilityRole="button" className="min-h-[44px] items-center justify-center active:opacity-70">
              <Text className="text-[17px] font-semibold text-ink-2">{cancel.text}</Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}
