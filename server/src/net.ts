import { lookup as dnsLookup } from 'node:dns/promises'
import { isPrivateAddress } from '@mxgi/app-kit/server'

/** Outgoing requests to addresses people give us (recipe links, image links, own AI addresses). */

export type Net = {
  lookup?: (host: string) => Promise<{ address: string }[]>
  fetch?: typeof fetch
}

export class BlockedAddress extends Error {}

const lookupOf = (net: Net = {}) => net.lookup ?? ((host: string) => dnsLookup(host, { all: true }))

/** Only public https addresses: the server must not be a door into our own network. */
export async function assertPublic(url: URL, net?: Net) {
  if (url.protocol !== 'https:') throw new BlockedAddress('Only https links')
  const lookup = lookupOf(net)
  const addresses = await lookup(url.hostname)
  if (!addresses.length || addresses.some((a) => isPrivateAddress(a.address))) throw new BlockedAddress('Address not allowed')
}

/** GET that follows redirects by hand, so every hop gets the same address check. Returns the final response and its address. */
export async function fetchPublic(link: string | URL, headers: Record<string, string>, net: Net = {}) {
  const get = net.fetch ?? fetch
  let url = new URL(link)
  for (let hop = 0; hop < 4; hop++) {
    await assertPublic(url, net)
    const res = await get(url, { redirect: 'manual', headers, signal: AbortSignal.timeout(10_000) })
    const next = res.headers.get('location')
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url)
      continue
    }
    return { res, url }
  }
  throw new BlockedAddress('Too many redirects')
}

/** Reads a body up to max bytes. Null when it is longer: the rest is never downloaded. */
export async function readLimited(res: Response, max: number) {
  if (Number(res.headers.get('content-length') ?? 0) > max) {
    await res.body?.cancel()
    return null
  }
  const chunks: Uint8Array[] = []
  let size = 0
  for await (const chunk of res.body ?? []) {
    size += chunk.byteLength
    if (size > max) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
