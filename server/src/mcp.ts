import { McpServer, createMcpHandler, validateOriginHeader } from '@modelcontextprotocol/server'
import type { Db } from './db.ts'
import type { Net } from './net.ts'
import { viennaToday } from './tools/common.ts'
import { TOOLS, ToolError, type ToolContext } from './tools/index.ts'

/**
 * Bunny Basket as a remote MCP server (Streamable HTTP, stateless) at /mcp, for Claude and other AI agents.
 * It is an OAuth resource server only: Logto signs the access tokens (own audience, see auth.ts), or the person
 * uses their MCP token (bbm_…). app.ts checks the token, Origin and rate limits before a request gets here.
 */

export type McpConfig = {
  /** Public address of the server, e.g. https://bunny-basket.example. */
  publicUrl: string
  /** Resource identifier of /mcp: the audience of its access tokens. */
  resource: string
  /** Logto's issuer, the authorization server. */
  issuer: string
  /** Permissions advertised to clients (Logto refuses dynamic clients that ask for none). */
  scopes: string[]
  net?: Net
}

const INSTRUCTIONS = `Bunny Basket: a household's recipe book, week plan, shopping list sorted by the walk through an Austrian supermarket,
and the person's calorie diary. Recipes, plan, list, own products and Mahlzeiten are shared with the household; diary and goal are personal.
Days are YYYY-MM-DD; without a day, tools use today in Austria. Meals (slot): fruehstueck, mittag, abend, snack.
Names are often German (Topfen, Paradeiser, Faschiertes). The app does not track water or drinking.`

export const metadataPath = (resource: string) => `/.well-known/oauth-protected-resource${new URL(resource).pathname.replace(/\/$/, '')}`

/** RFC 9728 Protected Resource Metadata: where clients find the authorization server. */
export const protectedResourceMetadata = (config: McpConfig) => ({
  resource: config.resource,
  authorization_servers: [config.issuer],
  scopes_supported: config.scopes,
  bearer_methods_supported: ['header'],
  resource_name: 'Bunny Basket',
  resource_documentation: 'https://github.com/MaxGierlachowski/bunny-basket/blob/main/docs/mcp.md',
})

/** The 401 answer's challenge, so clients can discover how to sign in (MCP authorization, RFC 6750 and 9728). */
export function challenge(config: McpConfig, tokenGiven: boolean) {
  const parts = [`resource_metadata="${config.publicUrl}${metadataPath(config.resource)}"`]
  if (config.scopes.length) parts.push(`scope="${config.scopes.join(' ')}"`)
  if (tokenGiven) parts.push('error="invalid_token"', 'error_description="The token is invalid, expired or not meant for this server"')
  return `Bearer ${parts.join(', ')}`
}

/** The MCP spec asks servers to refuse requests whose Origin is present and not ours (DNS rebinding). Agents send none. */
export const originAllowed = (origin: string | undefined, hostnames: string[]) => validateOriginHeader(origin, hostnames).ok

function server(ctx: ToolContext) {
  const mcp = new McpServer({ name: 'bunny-basket', title: 'Bunny Basket', version: '1.0.0' }, { instructions: INSTRUCTIONS })
  for (const tool of TOOLS) {
    mcp.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.input,
        annotations: { title: tool.title, readOnlyHint: !!tool.readOnly, destructiveHint: !!tool.destructive, idempotentHint: !!tool.idempotent, openWorldHint: !!tool.openWorld },
      },
      async (input: unknown) => {
        try {
          const result = await tool.run(input as never, ctx)
          return { content: [{ type: 'text' as const, text: JSON.stringify(result ?? null) }] }
        } catch (error) {
          if (!(error instanceof ToolError)) console.error(`mcp tool ${tool.name}`, error)
          return { isError: true, content: [{ type: 'text' as const, text: error instanceof ToolError ? error.message : 'Something went wrong on the server. Try again later.' }] }
        }
      },
    )
  }
  return mcp
}

/** Answers one MCP request for an authenticated user. A fresh server per request: nothing is kept between requests. */
export function createMcp(db: Db, config: McpConfig) {
  const handler = createMcpHandler(({ authInfo }) => server({ db, userId: String(authInfo?.extra?.userId), publicUrl: config.publicUrl, today: viennaToday, net: config.net }), {
    legacy: 'stateless',
    maxRequestBodySize: 8 * 1024 * 1024,
  })
  return (request: Request, userId: string) => handler.fetch(request, { authInfo: { token: '', clientId: 'bunny-basket', scopes: [], extra: { userId } } })
}
