import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { AI_KEY_CODES, PROVIDERS, type AiConnection, type AiConnectionInput, type AiConnections, type AiProvider, type AiSettings, type AiUse } from '../../shared/buddy.ts'
import type { Db } from './db.ts'
import { ensureUser } from './households.ts'
import { assertPublic, BlockedAddress, type Net } from './net.ts'

/**
 * The person's AI keys, one per use (Buddy, photos), encrypted with AES-256-GCM under a secret from the environment.
 * The nonce is random per key; user, use, provider and address are the additional data, so a stored key can neither be
 * moved to another person nor sent somewhere else, not even by changing the table. The API only tells whether a key
 * exists and its last four characters. Without the secret everything else works and saving a key says why it cannot.
 */

export const SECRET_ENV = 'AI_KEY_SECRET'

/** 32 random bytes as base64 (`openssl rand -base64 32`). Missing: null. Anything else stops the server at start. */
export function keySecretFromEnv(env: Record<string, string | undefined> = process.env) {
  const value = env[SECRET_ENV]?.trim()
  if (!value) return null
  const bytes = Buffer.from(value, 'base64')
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value) || bytes.length !== 32) throw new Error(`${SECRET_ENV} must be 32 random bytes in base64, create it with: openssl rand -base64 32`)
  return bytes
}

/** A refusal the app can act on (code from AI_KEY_CODES). The message never contains a key. */
export class KeyError extends Error {
  status: 400 | 409 | 503
  code: string
  constructor(status: KeyError['status'], code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

const unavailable = () => new KeyError(503, AI_KEY_CODES.unavailable, 'Dieser Server kann gerade keine KI-Schlüssel speichern.')

type Row = { provider: AiProvider; model: string | null; base_url: string | null; nonce: Uint8Array; ciphertext: Uint8Array; hint: string }

const context = (userId: string, use: AiUse, provider: AiProvider, baseUrl: string | null) => Buffer.from(['bunny-basket/ai-key/v1', userId, use, provider, baseUrl ?? ''].join('\0'))

/** Bytes of the GCM authentication tag, at the end of the ciphertext. */
const TAG = 16

export function encrypt(secret: Buffer, aad: Buffer, key: string) {
  const nonce = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', secret, nonce, { authTagLength: TAG }).setAAD(aad)
  return { nonce, ciphertext: Buffer.concat([cipher.update(key, 'utf8'), cipher.final(), cipher.getAuthTag()]) }
}

/** The key, or null when it cannot be read (other secret, changed row, cut off tag). */
export function decrypt(secret: Buffer, aad: Buffer, nonce: Uint8Array, ciphertext: Uint8Array) {
  if (ciphertext.length < TAG) return null
  try {
    const data = Buffer.from(ciphertext)
    const decipher = createDecipheriv('aes-256-gcm', secret, nonce, { authTagLength: TAG }).setAAD(aad)
    decipher.setAuthTag(data.subarray(-TAG))
    return Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]).toString('utf8')
  } catch {
    return null
  }
}

const rowOf = (db: Db, userId: string, use: AiUse) =>
  db.prepare('SELECT provider, model, base_url, nonce, ciphertext, hint FROM ai_keys WHERE user_id = ? AND purpose = ?').get(userId, use) as Row | undefined

const keyOf = (secret: Buffer | null, userId: string, use: AiUse, row: Row) => (secret ? decrypt(secret, context(userId, use, row.provider, row.base_url), row.nonce, row.ciphertext) : null)

const view = (secret: Buffer | null, userId: string, use: AiUse, row: Row | undefined): AiConnection | null =>
  row ? { provider: row.provider, model: row.model ?? undefined, baseUrl: row.base_url ?? undefined, hint: row.hint, usable: keyOf(secret, userId, use, row) !== null } : null

export function connections(db: Db, secret: Buffer | null, userId: string): AiConnections {
  return { available: !!secret, buddy: view(secret, userId, 'buddy', rowOf(db, userId, 'buddy')), photos: view(secret, userId, 'photos', rowOf(db, userId, 'photos')) }
}

/** Whether a key is saved and for which provider, without reading it (MCP). */
export function connected(db: Db, userId: string, use: AiUse) {
  const row = rowOf(db, userId, use)
  return row ? { connected: true, provider: PROVIDERS[row.provider].label } : { connected: false }
}

/**
 * Saves provider, model and address, with a new key or for the stored one. The stored key stays bound to its provider and
 * address: changing either needs the key again, so nobody can redirect it. Own addresses must be public https.
 */
export async function saveConnection(db: Db, secret: Buffer | null, net: Net | undefined, userId: string, use: AiUse, input: AiConnectionInput) {
  const provider = input.provider
  const baseUrl = provider === 'custom' ? (input.baseUrl?.replace(/\/+$/, '') ?? null) : null
  const model = input.model?.trim() || null
  if (provider === 'custom' && !baseUrl) throw new KeyError(400, 'AI_ADDRESS_MISSING', 'Für eine eigene Adresse fehlt die Adresse.')
  if (baseUrl) {
    try {
      await assertPublic(new URL(baseUrl), net)
    } catch (e) {
      if (e instanceof BlockedAddress) throw new KeyError(400, 'AI_ADDRESS_BLOCKED', 'Diese Adresse geht nicht: nur öffentliche https Adressen.')
      throw new KeyError(400, 'AI_ADDRESS_BLOCKED', 'Diese Adresse wurde nicht gefunden.')
    }
  }
  ensureUser(db, userId)
  const stored = rowOf(db, userId, use)
  const key = input.key?.trim()
  if (!key) {
    if (!stored || stored.provider !== provider || stored.base_url !== baseUrl)
      throw new KeyError(409, AI_KEY_CODES.required, 'Für einen anderen Anbieter oder eine andere Adresse gib den Schlüssel neu ein.')
    db.prepare('UPDATE ai_keys SET model = ?, updated_at = ? WHERE user_id = ? AND purpose = ?').run(model, new Date().toISOString(), userId, use)
  } else {
    if (!secret) throw unavailable()
    const { nonce, ciphertext } = encrypt(secret, context(userId, use, provider, baseUrl), key)
    db.prepare(
      `INSERT INTO ai_keys (user_id, purpose, provider, model, base_url, nonce, ciphertext, hint, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, purpose) DO UPDATE SET provider = excluded.provider, model = excluded.model, base_url = excluded.base_url,
         nonce = excluded.nonce, ciphertext = excluded.ciphertext, hint = excluded.hint, updated_at = excluded.updated_at`,
    ).run(userId, use, provider, model, baseUrl, nonce, ciphertext, key.slice(-4), new Date().toISOString())
  }
  return view(secret, userId, use, rowOf(db, userId, use))!
}

export function removeConnection(db: Db, userId: string, use: AiUse) {
  db.prepare('DELETE FROM ai_keys WHERE user_id = ? AND purpose = ?').run(userId, use)
}

/**
 * The stored connection with its key, for one request to the provider. The only place a key is decrypted; it goes
 * nowhere but to the provider and address it was saved for (ai.ts checks the address again on every call).
 */
export function storedAi(db: Db, secret: Buffer | null, userId: string, use: AiUse): AiSettings {
  const row = rowOf(db, userId, use)
  if (!row) throw new KeyError(409, AI_KEY_CODES.missing, 'Im Konto ist noch kein KI-Schlüssel gespeichert.')
  if (!secret) throw unavailable()
  const key = keyOf(secret, userId, use, row)
  if (key === null) throw new KeyError(409, AI_KEY_CODES.unreadable, 'Der gespeicherte KI-Schlüssel lässt sich nicht mehr lesen. Bitte gib ihn neu ein.')
  return { key, provider: row.provider, model: row.model ?? undefined, baseUrl: row.base_url ?? undefined }
}
