import { act, screen } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import { Text } from 'react-native'
import { create } from 'zustand'
import Layout from '@/app/_layout'
import Callback from '@/app/callback'
import Demo from '@/app/demo'
import { useSettings } from '@/store/settings'

const mockAccount = create(() => ({ signedIn: false }))

jest.mock('@/global.css', () => ({}))
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }))
jest.mock('@/lib/reminders', () => ({ useReminders: () => undefined }))
jest.mock('@/store/storage', () => ({ storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } }))
jest.mock('@/lib/auth', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => {
    const { useSettings } = jest.requireActual('@/store/settings')
    const demo = useSettings((s: { demo: boolean }) => s.demo)
    return { ready: true, demo, signedIn: mockAccount((s) => s.signedIn) || demo }
  },
}))

const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>
  }
const routes = { _layout: Layout, callback: Callback, demo: Demo, welcome: page('Willkommen'), onboarding: page('Einrichtung'), '(tabs)/index': page('Heute') }

async function open(signedIn: boolean, onboarded: boolean) {
  mockAccount.setState({ signedIn })
  useSettings.setState({ onboarded, demo: false })
  await renderRouter(routes, { initialUrl: '/' })
}
const setSignedIn = (signedIn: boolean) => act(async () => mockAccount.setState({ signedIn }))

beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined)) // screens left out of `routes`

test('first login leads to the onboarding', async () => {
  await open(false, false)
  expect(screen.getByText('Willkommen')).toBeTruthy()
  await setSignedIn(true)
  expect(screen.getByText('Einrichtung')).toBeTruthy()
})

test('login on a phone that is set up leads to today, logout back to welcome', async () => {
  await open(false, true)
  await setSignedIn(true)
  expect(screen.getByText('Heute')).toBeTruthy()
  await setSignedIn(false)
  expect(screen.getByText('Willkommen')).toBeTruthy()
  expect(useSettings.getState().demo).toBe(false)
})

test('restart before the onboarding is done continues with it', async () => {
  await open(true, false)
  expect(screen.getByText('Einrichtung')).toBeTruthy()
})
