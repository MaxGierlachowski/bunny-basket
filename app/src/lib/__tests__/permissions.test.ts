/**
 * @jest-environment node
 */
/// <reference types="node" />
import { execFileSync } from 'node:child_process'
import path from 'node:path'

// Runs every config plugin the way prebuild does (`expo config --type introspect`) and reads the generated
// AndroidManifest and Info.plist. A plugin option like `microphonePermission: false` blocks or deletes what
// app.json asks for elsewhere, so only the resolved result tells whether Buddy can use the microphone.
const root = path.join(__dirname, '../../..')
const introspect = () => {
  const out = execFileSync(path.join(root, 'node_modules/.bin/expo'), ['config', '--type', 'introspect', '--json'], { cwd: root, encoding: 'utf8', env: { ...process.env, EXPO_NO_TELEMETRY: '1' } })
  return JSON.parse(out)._internal.modResults
}

type Permission = { $: Record<string, string> }
let mods: { android: { manifest: { manifest: { 'uses-permission': Permission[] } } }; ios: { infoPlist: Record<string, unknown> } }
beforeAll(() => {
  mods = introspect()
}, 60_000)

test('Android keeps RECORD_AUDIO in the final manifest', () => {
  const entries = mods.android.manifest.manifest['uses-permission'].filter((p) => p.$['android:name'] === 'android.permission.RECORD_AUDIO')
  expect(entries.length).toBeGreaterThan(0)
  // tools:node="remove" strips the permission from every library manifest when Gradle merges them.
  expect(entries.filter((p) => p.$['tools:node'] === 'remove')).toEqual([])
})

test('iOS keeps the German microphone text', () => {
  expect(mods.ios.infoPlist.NSMicrophoneUsageDescription).toBe('Bunny Basket nimmt deine Stimme auf, wenn du mit Buddy sprichst.')
})
