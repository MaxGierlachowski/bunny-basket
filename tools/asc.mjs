// App Store Connect API. Environment: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8 (team key, as in the repository secrets).
import { createPrivateKey, sign } from 'node:crypto'

export const b64url = (b) => Buffer.from(b).toString('base64url')

function ascToken() {
  const header = b64url(JSON.stringify({ alg: 'ES256', kid: process.env.ASC_KEY_ID, typ: 'JWT' }))
  const now = Math.floor(Date.now() / 1000)
  const payload = b64url(JSON.stringify({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }))
  const key = createPrivateKey(process.env.ASC_KEY_P8.replace(/\\n/g, '\n'))
  const signature = sign('sha256', Buffer.from(`${header}.${payload}`), { key, dsaEncoding: 'ieee-p1363' })
  return `${header}.${payload}.${b64url(signature)}`
}

export async function asc(method, path, body) {
  const res = await fetch(path.startsWith('http') ? path : `https://api.appstoreconnect.apple.com${path}`, {
    method,
    headers: { authorization: `Bearer ${ascToken()}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  if (!res.ok) {
    let detail = text
    try {
      detail = JSON.parse(text)
        .errors.map((e) => `${e.title}: ${e.detail}`)
        .join('; ')
    } catch {}
    throw new Error(`${method} ${path.split('?')[0]} → ${res.status} ${detail}`)
  }
  return text ? JSON.parse(text) : {}
}
