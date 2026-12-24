import type { UpdateOffer } from '@mxgi/app-kit/updates'
import { act, renderHook } from '@testing-library/react-native'
import { useSegments } from 'expo-router'
import { AppState } from 'react-native'
import { closeDialog, dialog, useDialog } from '../dialog'
import { useUpdates } from '../updates'

// What an update is and "one question per day" have their tests in app-kit. Here: the moment and the dialogs of this app.
const mockUpdater = {
  state: { waiting: null as unknown, asking: null as unknown },
  listeners: new Set<() => void>(),
  set(state: { waiting: unknown; asking: unknown }) {
    this.state = state
    this.listeners.forEach((listener) => listener())
  },
  check: jest.fn(async () => undefined),
  accept: jest.fn(async () => true),
}
jest.mock('@mxgi/app-kit/native', () => ({
  ...jest.requireActual('@mxgi/app-kit/native'),
  createAppUpdater: () => ({
    getState: () => mockUpdater.state,
    subscribe: (listener: () => void) => {
      mockUpdater.listeners.add(listener)
      return () => mockUpdater.listeners.delete(listener)
    },
    check: () => mockUpdater.check(),
    downloaded: async () => undefined,
    present: async () => mockUpdater.set({ waiting: null, asking: mockUpdater.state.waiting }),
    dismiss: () => mockUpdater.set({ ...mockUpdater.state, asking: null }),
    accept: (...offer: []) => mockUpdater.accept(...offer),
  }),
}))
jest.mock('expo-router', () => ({ useSegments: jest.fn() }))
jest.mock('@/store/storage', () => ({
  keyValue: { getItem: () => null, setItem: () => undefined },
  storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}))

const offer: UpdateOffer = { kind: 'page', source: 'testflight', key: 'a', version: '1.0.0', build: '6', urls: ['itms-beta://'] }
const segments = (value: string) => jest.mocked(useSegments).mockReturnValue([value] as never)
const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 1900)))
const found = (value: UpdateOffer) => act(() => mockUpdater.set({ waiting: value, asking: null }))
const open = () => useDialog.getState().dialog

beforeEach(() => {
  jest.clearAllMocks()
  AppState.currentState = 'active'
  segments('(tabs)')
  closeDialog()
  mockUpdater.set({ waiting: null, asking: null })
})

test('TestFlight: names the build, the button accepts the offer', async () => {
  await renderHook(() => useUpdates(true))
  expect(mockUpdater.check).toHaveBeenCalledTimes(1)
  await found(offer)
  await settle()
  expect(open()?.message).toContain('1.0.0 (6)')
  open()!.buttons[0].onPress!()
  expect(mockUpdater.accept).toHaveBeenCalledWith(offer)
})

test('a finished download from Google Play asks for a restart', async () => {
  await renderHook(() => useUpdates(true))
  await found({ ...offer, kind: 'restart', source: 'play' })
  await settle()
  expect(open()?.buttons.map((b) => b.text)).toEqual(['Neu starten', 'Später'])
})

test('waits outside the tabs and while another dialog is open, looks for nothing before the sign-in', async () => {
  segments('recipe')
  const hook = await renderHook(({ signedIn }: { signedIn: boolean }) => useUpdates(signedIn), { initialProps: { signedIn: false } })
  expect(mockUpdater.check).not.toHaveBeenCalled()
  await hook.rerender({ signedIn: true })
  await found(offer)
  await settle()
  expect(open()).toBeNull()
  dialog('Andere Frage')
  segments('(tabs)')
  await hook.rerender({ signedIn: true })
  await settle()
  expect(open()?.title).toBe('Andere Frage')
  closeDialog()
  await settle()
  expect(open()?.title).toBe('Update verfügbar')
}, 15_000)
