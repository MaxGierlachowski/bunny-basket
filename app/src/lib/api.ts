import { useSettings } from '@/store/settings'
import { API_URL } from './config'
import { t } from '@/lib/i18n'

/** What the UI needs to know about a failed request. */
export type ApiErrorKind = 'offline' | 'unauthorized' | 'validation' | 'rateLimited' | 'server'

export class ApiError extends Error {
  kind: ApiErrorKind
  status: number
  code?: string
  constructor(kind: ApiErrorKind, status: number, message: string, code?: string) {
    super(message)
    this.kind = kind
    this.status = status
    this.code = code
  }
}

const kindOf = (status: number): ApiErrorKind =>
  status === 401 ? 'unauthorized' : status === 429 ? 'rateLimited' : status < 500 ? 'validation' : 'server'

/** Set by the auth layer: returns a fresh Logto access token for our API, or null when signed out. */
let tokenSource: () => Promise<string | null> = async () => null
export const setTokenSource = (source: typeof tokenSource) => {
  tokenSource = source
}

type Options = { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; timeoutMs?: number }

/** JSON request to our API with the signed-in user's token. */
export async function api<T>(path: string, { method = 'GET', body, timeoutMs = 20_000 }: Options = {}): Promise<T> {
  if (useSettings.getState().demo) throw new ApiError('validation', 0, t('Im Demo-Modus nicht verfügbar. Mit einem Konto geht das.'))
  const token = await tokenSource().catch(() => null)
  if (!token) throw new ApiError('unauthorized', 401, t('Nicht angemeldet'))
  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}`, ...(body !== undefined && { 'Content-Type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    throw new ApiError('offline', 0, String((e as Error)?.message ?? e))
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(kindOf(res.status), res.status, data?.error ?? `HTTP ${res.status}`, data?.code)
  return data as T
}

/** A message a person can read. */
export function errorText(e: unknown) {
  if (!(e instanceof ApiError)) return t('Da ist etwas schiefgelaufen.')
  if (e.kind === 'offline') return t('Keine Verbindung. Versuch es gleich nochmal.')
  if (e.kind === 'rateLimited') return t('Kurz durchatmen, zu viele Anfragen auf einmal.')
  if (e.kind === 'unauthorized') return t('Bitte melde dich neu an.')
  return e.message
}
