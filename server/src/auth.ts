import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

/**
 * Logto (OIDC) access tokens. The user id is the token subject. The app's tokens are for the API resource (/api),
 * tokens of AI agents for the MCP resource (/mcp): two audiences, so neither opens the other.
 */
export type AuthConfig = { issuer: string; audience: string; mcpAudience: string; keys?: JWTVerifyGetKey }

export const LOGTO_ENDPOINT = 'https://auth.bunny-basket.hosting.home.mxgi.io'
export const PUBLIC_URL = 'https://bunny-basket.hosting.home.mxgi.io'

/** Public address of this server, without a trailing slash. */
export const publicUrlFromEnv = (env = process.env) => (env.PUBLIC_URL ?? PUBLIC_URL).replace(/\/+$/, '')

export function authConfigFromEnv(env = process.env): AuthConfig {
  const endpoint = (env.LOGTO_ENDPOINT ?? LOGTO_ENDPOINT).replace(/\/+$/, '')
  const publicUrl = publicUrlFromEnv(env)
  return { issuer: `${endpoint}/oidc`, audience: env.API_RESOURCE ?? `${publicUrl}/api`, mcpAudience: env.MCP_RESOURCE ?? `${publicUrl}/mcp` }
}

/** Returns a function that turns a bearer token into a user id, or null when the token is not valid. */
export function createVerifier({ issuer, audience, keys }: Pick<AuthConfig, 'issuer' | 'audience' | 'keys'>) {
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
