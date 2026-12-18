import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

/** Logto (OIDC) access tokens for our API resource. The user id is the token subject. */
export type AuthConfig = { issuer: string; audience: string; keys?: JWTVerifyGetKey }

export const LOGTO_ENDPOINT = 'https://auth.bunny-basket.hosting.home.mxgi.io'
export const API_RESOURCE = 'https://bunny-basket.hosting.home.mxgi.io/api'

export function authConfigFromEnv(env = process.env): AuthConfig {
  const endpoint = (env.LOGTO_ENDPOINT ?? LOGTO_ENDPOINT).replace(/\/+$/, '')
  return { issuer: `${endpoint}/oidc`, audience: env.API_RESOURCE ?? API_RESOURCE }
}

/** Returns a function that turns a bearer token into a user id, or null when the token is not valid. */
export function createVerifier({ issuer, audience, keys }: AuthConfig) {
  const jwks = keys ?? createRemoteJWKSet(new URL(`${issuer}/jwks`))
  return async (token: string) => {
    try {
      const { payload } = await jwtVerify(token, jwks, { issuer, audience })
      return payload.sub ?? null
    } catch {
      return null
    }
  }
}
