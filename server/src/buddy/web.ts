import { fetchPublic, readLimited, type Net } from '../net.ts'
import { parseRecipeHtml } from '../recipeImport.ts'

/** A web page for Buddy: its text and pictures, loaded with the same address checks as every outgoing request (net.ts). */

const MAX_PAGE = 3_000_000
const MAX_TEXT = 6000

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')

export function pageText(html: string) {
  return decode(
    html
      .replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(br|p|div|li|h\d|tr)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

/** Pictures the page itself names: its share picture and the recipe's pictures. Only https. */
export function pageImages(html: string, base: URL) {
  const found: string[] = []
  for (const [, url] of html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/gi)) found.push(url)
  const image = parseRecipeHtml(html, base.toString())?.image
  if (image) found.push(image)
  const urls = found.flatMap((u) => {
    try {
      const url = new URL(decode(u), base)
      return url.protocol === 'https:' ? [url.toString()] : []
    } catch {
      return []
    }
  })
  return [...new Set(urls)].slice(0, 6)
}

export async function readPage(link: string, net?: Net) {
  const { res, url } = await fetchPublic(link, { 'User-Agent': 'Mozilla/5.0 bunny-basket/1.0', Accept: 'text/html' }, net)
  if (!res.ok) throw new Error(`The page answered ${res.status}`)
  const body = await readLimited(res, MAX_PAGE)
  if (!body) throw new Error('The page is too large')
  const html = body.toString('utf8')
  const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? '')
  const text = pageText(html)
  return { url: url.toString(), title: title.slice(0, 200), text: text.slice(0, MAX_TEXT), cut: text.length > MAX_TEXT, recipe: !!parseRecipeHtml(html, url.toString()), images: pageImages(html, url) }
}
