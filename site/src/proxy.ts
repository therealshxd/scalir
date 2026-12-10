import { NextResponse, type NextRequest } from 'next/server'

import { comingSoonSwitch, isLoggedIn } from '@/core/coming-soon/switch'
import { isComingSoon, isNoindex } from '@/core/flags'
import { samePath } from '@/core/paths'
import { site } from '@/site.config'

export const COMING_SOON_PATH = '/coming-soon'

// The admin, the API, Next internals and the /next routes (preview, health, email preview) keep
// working behind the coming soon page. Anything with a file extension (images, favicon, robots.txt,
// sitemaps, llms.txt) is a static file or a route of its own.
const PASSTHROUGH = /^\/(?:admin|api|_next|next)(?:\/|$)/
const STATIC_FILE = /\.[^/]+$/

/** Whether the coming soon page, when it's up, replaces this address. */
export const isBehindComingSoon = (pathname: string) =>
  !samePath(pathname, COMING_SOON_PATH) &&
  !PASSTHROUGH.test(pathname) &&
  !STATIC_FILE.test(pathname) &&
  // e.g. the unsubscribe page; the privacy policy opens as a popup instead (below)
  // With or without the trailing slash (a site with `trailingSlash: true` is asked for /unsubscribe/)
  !site.comingSoonPublicPaths.some((path) => samePath(path, pathname))

// This server's own address for the API: Docker sets PORT, `next dev` and `next start` answer on
// the port in the request
const ownOrigin = (request: NextRequest) =>
  `http://127.0.0.1:${process.env.PORT || request.nextUrl.port || 3000}`

/** The host the visitor asked for, lowercase and without its port. */
const requestHost = (request: NextRequest) =>
  (request.headers.get('host') ?? request.nextUrl.host).toLowerCase().replace(/:\d+$/, '')

/**
 * The coming soon page is up when its switch in the `coming-soon` global is on, or COMING_SOON=true
 * forces it. It is a rewrite, so the address bar keeps the requested URL; the privacy policy's
 * address shows it with the policy open as a popup (its own page would show the site's menu).
 * Anyone logged in to the admin sees the real site instead, so it can be checked on the live domain
 * before launch: the payload-token cookie is checked with Payload, not trusted, and those previews
 * are kept out of search engines. NOINDEX=true adds an X-Robots-Tag header on top of the meta tag
 * and robots.txt.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // A host the site serves differently (site.config.ts → hostRoute), e.g. a preview subdomain:
  // shown whatever the coming soon page says, which covers the site's own pages only
  const route = site.hostRoute?.(requestHost(request), pathname)
  if (route && /^\/(?!\/)/.test(route.rewrite)) {
    const response = NextResponse.rewrite(new URL(route.rewrite, request.url))
    if (route.noindex || isNoindex()) response.headers.set('X-Robots-Tag', 'noindex, nofollow')
    return response
  }

  const origin = ownOrigin(request)
  const comingSoon =
    isBehindComingSoon(pathname) && (isComingSoon() || (await comingSoonSwitch(origin)))
  const token = request.cookies.get('payload-token')?.value
  const editorPreview = comingSoon && !!token && (await isLoggedIn(origin, token))

  let response = NextResponse.next()
  if (comingSoon && !editorPreview) {
    const target = new URL(COMING_SOON_PATH, request.url)
    if (samePath(pathname, site.privacyPolicyPath)) target.searchParams.set('open', 'privacy')
    response = NextResponse.rewrite(target)
  }

  if (isNoindex() || editorPreview) response.headers.set('X-Robots-Tag', 'noindex, nofollow')

  return response
}

// With a proxy, Next buffers each request body up to `proxyClientMaxBodySize` (next.config.ts),
// cutting off anything bigger: raised there so video uploads arrive whole
export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
}
