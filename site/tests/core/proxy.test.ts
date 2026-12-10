// @vitest-environment node
import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { COMING_SOON_PATH, proxy } from '@/proxy'
import { forgetComingSoonSwitch } from '@/core/coming-soon/switch'
import type { SiteConfig } from '@/core/site'
import { site } from '@/site.config'

const run = (path: string) => proxy(new NextRequest(new URL(path, 'https://site.test')))
const rewrittenTo = async (path: string) => (await run(path)).headers.get('x-middleware-rewrite')

const GOOD_TOKEN = 'a-real-login'

/** The site's API: the Coming soon global's switch, and /api/users/me for GOOD_TOKEN only. */
const switchIs = (show: boolean | null | 'down') => {
  const api = vi.fn(async (url: string, init?: RequestInit) => {
    if (show === 'down') throw new Error('refused')
    if (url.endsWith('/api/users/me')) {
      const cookie = new Headers(init?.headers).get('cookie')
      return Response.json({ user: cookie === `payload-token=${GOOD_TOKEN}` ? { id: 1 } : null })
    }
    return Response.json({ show })
  })
  vi.stubGlobal('fetch', api)
  return api
}

const withCookie = (path: string, token: string) => {
  const request = new NextRequest(new URL(path, 'https://site.test'))
  request.cookies.set('payload-token', token)
  return proxy(request)
}

beforeEach(() => {
  forgetComingSoonSwitch()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('proxy', () => {
  describe('with the coming soon page up', () => {
    it.each(['/', '/about', '/news/a-post', '/administrators'])(
      'shows the coming soon page at %s',
      async (path) => {
        switchIs(true)
        expect(await rewrittenTo(path)).toBe(`https://site.test${COMING_SOON_PATH}`)
      },
    )

    it('opens the privacy policy over the coming soon page at its address', async () => {
      switchIs(true)
      expect(await rewrittenTo(site.privacyPolicyPath)).toBe(
        `https://site.test${COMING_SOON_PATH}?open=privacy`,
      )
    })

    it('opens it with or without the trailing slash (sites with `trailingSlash: true`)', async () => {
      switchIs(true)
      expect(await rewrittenTo(`${site.privacyPolicyPath}/`)).toBe(
        `https://site.test${COMING_SOON_PATH}?open=privacy`,
      )
    })

    it.each([
      '/admin',
      '/admin/collections/subscribers',
      '/api/users/me',
      '/_next/webpack-hmr',
      '/next/preview',
      '/favicon.ico',
      '/brand/logo.png',
      '/sitemap.xml',
      '/llms.txt',
      ...site.comingSoonPublicPaths,
      // With the trailing slash too (sites with `trailingSlash: true`)
      ...site.comingSoonPublicPaths.map((path) => `${path}/`),
      COMING_SOON_PATH,
      `${COMING_SOON_PATH}/`,
    ])('leaves %s alone, without asking the API', async (path) => {
      const api = switchIs(true)
      expect(await rewrittenTo(path)).toBeNull()
      expect(api).not.toHaveBeenCalled()
    })
  })

  describe('for someone logged in to the admin', () => {
    it('shows the real site, kept out of search engines', async () => {
      switchIs(true)
      const response = await withCookie('/about', GOOD_TOKEN)
      expect(response.headers.get('x-middleware-rewrite')).toBeNull()
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    })

    it('keeps the coming soon page for a cookie that is not a real login', async () => {
      switchIs(true)
      const response = await withCookie('/about', 'made-up')
      expect(response.headers.get('x-middleware-rewrite')).toBe(
        `https://site.test${COMING_SOON_PATH}`,
      )
    })

    it('checks a login once, then remembers it', async () => {
      const api = switchIs(true)
      await withCookie('/', GOOD_TOKEN)
      await withCookie('/about', GOOD_TOKEN)
      const loginChecks = api.mock.calls.filter(([url]) => String(url).endsWith('/users/me'))
      expect(loginChecks).toHaveLength(1)
    })

    it('keeps the coming soon page when the login cannot be checked', async () => {
      vi.stubEnv('COMING_SOON', 'true')
      switchIs('down')
      const response = await withCookie('/', GOOD_TOKEN)
      expect(response.headers.get('x-middleware-rewrite')).toBe(
        `https://site.test${COMING_SOON_PATH}`,
      )
    })
  })

  it('serves every route as normal when the switch is off', async () => {
    switchIs(false)
    expect(await rewrittenTo('/')).toBeNull()
    expect(await rewrittenTo(site.privacyPolicyPath)).toBeNull()
  })

  it('counts a switch never saved as on', async () => {
    switchIs(null)
    expect(await rewrittenTo('/')).toBe(`https://site.test${COMING_SOON_PATH}`)
  })

  it('keeps the coming soon page up with COMING_SOON=true, whatever the switch says', async () => {
    vi.stubEnv('COMING_SOON', 'true')
    const api = switchIs(false)
    expect(await rewrittenTo('/')).toBe(`https://site.test${COMING_SOON_PATH}`)
    expect(api).not.toHaveBeenCalled()
  })

  it('remembers the switch for a few seconds instead of asking on every request', async () => {
    const api = switchIs(false)
    await run('/')
    await run('/events')
    expect(api).toHaveBeenCalledTimes(1)
    expect(api).toHaveBeenCalledWith(
      'http://127.0.0.1:3000/api/globals/coming-soon?depth=0',
      expect.anything(),
    )
  })

  it('stays hidden when the API cannot be reached and nothing is known yet', async () => {
    switchIs('down')
    expect(await rewrittenTo('/')).toBe(`https://site.test${COMING_SOON_PATH}`)
  })

  it('sends a noindex header only when NOINDEX=true', async () => {
    switchIs(false)
    vi.stubEnv('NOINDEX', 'true')
    expect((await run('/')).headers.get('x-robots-tag')).toBe('noindex, nofollow')

    vi.stubEnv('NOINDEX', 'false')
    expect((await run('/')).headers.get('x-robots-tag')).toBeNull()
  })

  describe('with a host route (site.config.ts → hostRoute)', () => {
    const atHost = (url: string) => proxy(new NextRequest(new URL(url)))
    // The site's own hostRoute (if it has one) is swapped for this test's, then put back
    const config = site as { hostRoute?: SiteConfig['hostRoute'] }
    const own = config.hostRoute
    beforeEach(() => {
      config.hostRoute = (host, pathname) => {
        const slug = host.match(/^([a-z0-9-]+)\.site\.test$/)?.[1]
        if (!slug || slug === 'www' || pathname.startsWith('/api')) return null
        return pathname === '//evil.test' ? { rewrite: pathname } : { rewrite: `/preview-site/${slug}${pathname}`, noindex: true }
      }
    })
    afterEach(() => {
      config.hostRoute = own
    })

    it('rewrites a preview host to its route, past the coming soon page, kept out of search', async () => {
      const api = switchIs(true)
      const response = await atHost('https://acme.site.test:3000/')
      expect(response.headers.get('x-middleware-rewrite')).toBe('https://acme.site.test:3000/preview-site/acme/')
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
      expect(api).not.toHaveBeenCalled()
    })

    it('leaves every other host and path to the site as usual', async () => {
      switchIs(true)
      for (const url of ['https://site.test/', 'https://www.site.test/', 'https://acme.site.test/api/x']) {
        expect(String((await atHost(url)).headers.get('x-middleware-rewrite'))).not.toContain('/preview-site/')
      }
    })

    it('refuses a rewrite that leaves the app', async () => {
      switchIs(false)
      expect((await atHost('https://acme.site.test//evil.test')).headers.get('x-middleware-rewrite')).toBeNull()
    })
  })
})
