import { parseTikTokLink, type TikTokPost } from './links'

// Following a TikTok share link (https://vm.tiktok.com/…/, https://www.tiktok.com/t/…/) to the post
// it opens, when a TikTok video is saved. Server only. Only TikTok's own addresses are followed,
// over HTTPS, a few hops at most, so a pasted link can't send the server anywhere else.

const HOPS = 4
/** For all the hops together: a save waits for this at most */
const BUDGET_MS = 8_000

/**
 * The post a link opens: at once for a full link, by following TikTok's redirects for a share
 * link. Null when it isn't a TikTok post, or TikTok couldn't be reached.
 */
export async function resolveTikTokLink(input: string): Promise<TikTokPost | null> {
  let parsed = parseTikTokLink(input)
  const signal = AbortSignal.timeout(BUDGET_MS)
  for (let hop = 0; hop < HOPS && parsed?.kind === 'short'; hop++) {
    try {
      const response = await fetch(parsed.url, {
        cache: 'no-store',
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; website link check)' },
        redirect: 'manual',
        signal,
      })
      const location = response.headers.get('location')
      await response.body?.cancel()
      if (!location) return null
      parsed = parseTikTokLink(new URL(location, parsed.url).toString())
    } catch {
      // Unreachable, too slow, or an address that isn't one
      return null
    }
  }
  return parsed?.kind === 'post'
    ? { id: parsed.id, handle: parsed.handle, type: parsed.type }
    : null
}
