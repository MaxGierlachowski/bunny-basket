import { aiTarget, searchesWeb, type BuddySource } from '../../../shared/buddy.ts'
import { redact, type AiCall } from '../ai.ts'
import { assertPublic, BlockedAddress } from '../net.ts'

/**
 * Web search with the person's own key, through the provider's native search. Their OpenAI compatible chat endpoints
 * do not search (OpenAI: Responses API only; Anthropic documents only function tools there), so this is a separate
 * request to the provider's own API. Claude behind an own address (LiteLLM) is asked through the Messages API there.
 * Mistral, Google and other models at own addresses get no search: searchesWeb() is false.
 */

export type SearchResult = { text: string; sources: BuddySource[] }

export class SearchFailed extends Error {}

const prompt = (query: string, lang: 'de' | 'en') =>
  `Search the web for: ${query}\nAnswer briefly in ${lang === 'en' ? 'English' : 'German'} with the facts you found. For prices give shop, price and the date they are from. Say plainly what you could not find.`

async function post(ai: AiCall, url: string, headers: Record<string, string>, body: object) {
  let res: Response
  try {
    if (ai.baseUrl) await assertPublic(new URL(url), ai.net)
    res = await (ai.net?.fetch ?? fetch)(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: ai.signal ? AbortSignal.any([ai.signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000),
    })
  } catch (e) {
    if (ai.signal?.aborted) throw ai.signal.reason
    throw new SearchFailed(e instanceof BlockedAddress ? 'The AI address is not a public https address.' : 'The search provider is not reachable.')
  }
  const data = (await res.json().catch(() => null)) as any
  if (!res.ok) throw new SearchFailed(redact(String(data?.error?.message ?? `The search answered ${res.status}`), ai.key).slice(0, 300))
  return data
}

const unique = (sources: BuddySource[]) => [...new Map(sources.filter((s) => /^https:\/\//.test(s.url)).map((s) => [s.url, { url: s.url, title: (s.title || new URL(s.url).hostname).slice(0, 200) }])).values()].slice(0, 8)

/** OpenAI Responses API with the web_search tool. Citations are url_citation annotations, all sources come with include. */
async function openai(ai: AiCall, query: string, lang: 'de' | 'en'): Promise<SearchResult> {
  const data = await post(ai, 'https://api.openai.com/v1/responses', { Authorization: `Bearer ${ai.key}` }, {
    model: aiTarget(ai).model,
    tools: [{ type: 'web_search' }],
    tool_choice: 'required',
    include: ['web_search_call.action.sources'],
    input: prompt(query, lang),
  })
  const output: any[] = data?.output ?? []
  const texts = output.filter((o) => o.type === 'message').flatMap((o) => o.content ?? []).filter((c: any) => c.type === 'output_text')
  const cited = texts.flatMap((c: any) => c.annotations ?? []).filter((a: any) => a.type === 'url_citation')
  const consulted = output.filter((o) => o.type === 'web_search_call').flatMap((o) => o.action?.sources ?? [])
  return { text: texts.map((c: any) => c.text).join('\n'), sources: unique([...cited, ...consulted]) }
}

/** Anthropic Messages API with the server tool web_search_20250305. Errors come inside the result block. */
async function anthropic(ai: AiCall, query: string, lang: 'de' | 'en'): Promise<SearchResult> {
  const base = aiTarget(ai).baseUrl.replace(/\/v1$/, '')
  const auth: Record<string, string> = ai.baseUrl ? { Authorization: `Bearer ${ai.key}` } : { 'x-api-key': ai.key }
  const data = await post(ai, `${base}/v1/messages`, { ...auth, 'anthropic-version': '2023-06-01' }, {
    model: aiTarget(ai).model,
    max_tokens: 1500,
    tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 3 }],
    messages: [{ role: 'user', content: prompt(query, lang) }],
  })
  const blocks: any[] = data?.content ?? []
  const failed = blocks.find((b) => b.type === 'web_search_tool_result' && b.content?.type === 'web_search_tool_result_error')
  if (failed) throw new SearchFailed(`The search failed (${failed.content.error_code}).`)
  const texts = blocks.filter((b) => b.type === 'text')
  const cited = texts.flatMap((b) => b.citations ?? []).filter((c: any) => c.type === 'web_search_result_location')
  const results = blocks.filter((b) => b.type === 'web_search_tool_result').flatMap((b) => (Array.isArray(b.content) ? b.content : []))
  return { text: texts.map((b) => b.text).join(''), sources: unique([...cited, ...results]) }
}

const SEARCH = { openai, anthropic } as const

/** Searches with the person's provider. Throws SearchFailed when it cannot or found nothing to cite. */
export async function webSearch(ai: AiCall, query: string, lang: 'de' | 'en'): Promise<SearchResult> {
  if (!searchesWeb(ai)) throw new SearchFailed('Web search is not possible with this AI provider.')
  const result = await SEARCH[ai.baseUrl ? 'anthropic' : ((ai.provider ?? 'openai') as keyof typeof SEARCH)](ai, query, lang)
  if (!result.sources.length) throw new SearchFailed('The search found no sources.')
  return { ...result, text: result.text.slice(0, 6000) }
}
