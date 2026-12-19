import { create } from 'zustand'

export type DialogButton = { text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }
type Dialog = { title: string; message?: string; buttons: DialogButton[]; at: number }

/** The open dialog, shown by DialogHost. Replaces the grey system alerts with our own design. */
export const useDialog = create<{ dialog: Dialog | null }>(() => ({ dialog: null }))

/** Same shape as Alert.alert: title, optional message, buttons (an "OK" when none are given). */
export function dialog(title: string, message?: string, buttons: DialogButton[] = [{ text: 'OK' }]) {
  useDialog.setState({ dialog: { title, message, buttons, at: Date.now() } })
}

export const closeDialog = () => useDialog.setState({ dialog: null })

/** The tap that opened the dialog must not land on the backdrop and close it again. */
export const settled = () => Date.now() - (useDialog.getState().dialog?.at ?? 0) > 400
