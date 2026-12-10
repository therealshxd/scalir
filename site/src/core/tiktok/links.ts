// TikTok links (the tiktok module): which links are to one video or photo post, its number, when it
// was posted, and the address of TikTok's embed player for it. No server code: the admin's preview
// and the site's cards read it too.

export const TIKTOK_VIDEOS = 'tiktok-videos'

/** A post's number: TikTok's are 19 digits today; 15 to 21 allows for older and later ones */
const ID = '(\\d{15,21})'

const FULL = [
  // https://www.tiktok.com/@mrwardrobes/video/7705127982150487318 (or /photo/… for photo posts);
  // TikTok also opens it with no username (/@/video/…), as a link with none is saved
  new RegExp(`^/@([\\w.]{0,30})/(video|photo)/${ID}(?:/|$)`),
  // https://www.tiktok.com/embed/v2/…, /embed/…, /player/v1/… and the old https://m.tiktok.com/v/….html
  new RegExp(`^/(?:embed/v2|embed|player/v1)/${ID}(?:/|$)`),
  new RegExp(`^/v/${ID}(?:\\.html)?(?:/|$)`),
]

const isTikTokHost = (host: string) => host === 'tiktok.com' || host.endsWith('.tiktok.com')

/** The app's share links, which TikTok redirects to the video's own address */
const isShortLink = (url: URL) =>
  ['vm.tiktok.com', 'vt.tiktok.com'].includes(url.hostname) ||
  (/^(www\.|m\.)?tiktok\.com$/.test(url.hostname) && /^\/t\/[\w-]+\/?$/.test(url.pathname))

/** A video, or a photo post (a carousel); TikTok's player plays both */
export type PostType = 'video' | 'photo'

export type TikTokPost = { id: string; handle: string | null; type: PostType }

export type ParsedLink = ({ kind: 'post' } & TikTokPost) | { kind: 'short'; url: string } | null

/**
 * What a pasted link is: one post (its number, and the account's username when the link names it),
 * a share link still to be followed (`kind: 'short'`), or not a TikTok post at all (null).
 */
export function parseTikTokLink(input: unknown): ParsedLink {
  let url: URL
  try {
    url = new URL(String(input ?? '').trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !isTikTokHost(url.hostname)) return null
  if (isShortLink(url)) return { kind: 'short', url: `https://${url.hostname}${url.pathname}` }
  for (const pattern of FULL) {
    const match = url.pathname.match(pattern)
    if (match) {
      return match.length === 4
        ? { kind: 'post', handle: match[1] || null, type: match[2] as PostType, id: match[3] }
        : { kind: 'post', handle: null, type: 'video', id: match[1] }
    }
  }
  return null
}

/** The post's own page on TikTok. */
export const tiktokPostUrl = (id: string, handle?: string | null, type: PostType = 'video') =>
  `https://www.tiktok.com/@${handle ?? ''}/${type}/${id}`

/** An account's page on TikTok, from its username with or without the @. */
export const tiktokProfileUrl = (handle: string) =>
  `https://www.tiktok.com/@${handle.replace(/^@/, '')}`

/**
 * TikTok's embed player for one post (developers.tiktok.com/doc/embed-player), on www.tiktok.com
 * (allowed in frames by ../security.ts): the description, no music line, and the account's own
 * videos (not TikTok's picks) as related videos. `autoplay` when it replaces a card someone pressed.
 */
export const tiktokPlayerUrl = (id: string, { autoplay = false } = {}) =>
  `https://www.tiktok.com/player/v1/${id}?description=1&music_info=0&rel=0&autoplay=${autoplay ? 1 : 0}`

/**
 * When a post went up: TikTok's post numbers start with the time in seconds (the top 32 bits).
 * Null for a number that doesn't hold a believable date.
 */
export function tiktokPostedAt(id: string): Date | null {
  if (!/^\d{15,21}$/.test(id)) return null
  const seconds = Number(BigInt(id) >> BigInt(32))
  const date = new Date(seconds * 1000)
  const earliest = Date.UTC(2016, 0, 1)
  return seconds * 1000 >= earliest && seconds * 1000 <= Date.now() + 86_400_000 ? date : null
}
