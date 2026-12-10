// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  parseTikTokLink,
  tiktokPlayerUrl,
  tiktokPostedAt,
  tiktokPostUrl,
  tiktokProfileUrl,
} from '@/core/tiktok/links'
import { resolveTikTokLink } from '@/core/tiktok/resolve'

const ID = '7705127982150487318'

describe('TikTok links', () => {
  it('read a video or photo post from its own address, with or without extras', () => {
    expect(parseTikTokLink(`https://www.tiktok.com/@mrwardrobes/video/${ID}`)).toEqual({
      kind: 'post',
      handle: 'mrwardrobes',
      type: 'video',
      id: ID,
    })
    expect(
      parseTikTokLink(`https://www.tiktok.com/@mr.wardrobes_/video/${ID}?is_from_webapp=1&lang=en`),
    ).toEqual({ kind: 'post', handle: 'mr.wardrobes_', type: 'video', id: ID })
    expect(parseTikTokLink(`  https://tiktok.com/@a/photo/${ID}/  `)).toEqual({
      kind: 'post',
      handle: 'a',
      type: 'photo',
      id: ID,
    })
    // As a link with no username is saved (tiktokPostUrl)
    expect(parseTikTokLink(tiktokPostUrl(ID, null))).toEqual({
      kind: 'post',
      handle: null,
      type: 'video',
      id: ID,
    })
    // A photo post keeps its own address
    expect(tiktokPostUrl(ID, 'a', 'photo')).toBe(`https://www.tiktok.com/@a/photo/${ID}`)
    expect(parseTikTokLink(`https://m.tiktok.com/v/${ID}.html`)).toEqual({
      kind: 'post',
      handle: null,
      type: 'video',
      id: ID,
    })
    expect(parseTikTokLink(`https://www.tiktok.com/embed/v2/${ID}`)).toMatchObject({ id: ID })
    expect(parseTikTokLink(`https://www.tiktok.com/player/v1/${ID}?autoplay=1`)).toMatchObject({
      id: ID,
    })
  })

  it('know a share link still to be followed, without its tracking extras', () => {
    expect(parseTikTokLink('https://vm.tiktok.com/ZN8epSdAt/')).toEqual({
      kind: 'short',
      url: 'https://vm.tiktok.com/ZN8epSdAt/',
    })
    expect(parseTikTokLink('https://www.tiktok.com/t/ZTabc123/?_r=1')).toEqual({
      kind: 'short',
      url: 'https://www.tiktok.com/t/ZTabc123/',
    })
  })

  it('refuse anything that is not one TikTok post', () => {
    for (const link of [
      '',
      null,
      'not a link',
      `http://www.tiktok.com/@a/video/${ID}`, // not HTTPS
      `https://www.tiktok.com.evil.example/@a/video/${ID}`,
      `https://eviltiktok.com/@a/video/${ID}`,
      `https://www.tiktok.com/@a`, // a profile
      `https://www.tiktok.com/@a/video/123`, // too short a number
      `https://www.youtube.com/watch?v=${ID}`,
      `javascript:alert(1)//www.tiktok.com/@a/video/${ID}`,
    ]) {
      expect(parseTikTokLink(link)).toBeNull()
    }
  })

  it('build the post, profile and player addresses', () => {
    expect(tiktokPostUrl(ID, 'mrwardrobes')).toBe(`https://www.tiktok.com/@mrwardrobes/video/${ID}`)
    expect(tiktokProfileUrl('@mrwardrobes')).toBe('https://www.tiktok.com/@mrwardrobes')
    expect(tiktokPlayerUrl(ID)).toBe(
      `https://www.tiktok.com/player/v1/${ID}?description=1&music_info=0&rel=0&autoplay=0`,
    )
    expect(tiktokPlayerUrl(ID, { autoplay: true })).toMatch(/autoplay=1$/)
  })

  it('read when a post went up from its number', () => {
    // The old site's feed lists this one as posted on 6 Nov 2026 at 18:31
    expect(tiktokPostedAt(ID)?.toISOString()).toBe('2026-11-06T18:31:47.000Z')
    expect(tiktokPostedAt('100000000000000000')).toBeNull() // before TikTok
    expect(tiktokPostedAt('abc')).toBeNull()
  })
})

describe('Following a share link', () => {
  afterEach(() => vi.unstubAllGlobals())

  const redirects = (locations: (string | null)[]) => {
    const fetch = vi.fn(async () => {
      const location = locations.shift() ?? null
      return new Response(null, {
        status: location ? 302 : 200,
        headers: location ? { location } : {},
      })
    })
    vi.stubGlobal('fetch', fetch)
    return fetch
  }

  it('needs no request for a full link', async () => {
    const fetch = redirects([])
    expect(await resolveTikTokLink(`https://www.tiktok.com/@a/video/${ID}`)).toEqual({
      id: ID,
      handle: 'a',
      type: 'video',
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('follows TikTok’s redirects to the post, without following them itself', async () => {
    const fetch = redirects([
      'https://www.tiktok.com/t/ZTsecond/',
      `https://www.tiktok.com/@mrwardrobes/video/${ID}?_r=1&_t=abc`,
    ])
    expect(await resolveTikTokLink('https://vm.tiktok.com/ZN8abc/')).toEqual({
      id: ID,
      handle: 'mrwardrobes',
      type: 'video',
    })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[0]).toEqual([
      'https://vm.tiktok.com/ZN8abc/',
      expect.objectContaining({ redirect: 'manual' }),
    ])
  })

  it('stops at an address outside TikTok, a profile, a loop or no answer', async () => {
    redirects([`https://evil.example/@a/video/${ID}`])
    expect(await resolveTikTokLink('https://vm.tiktok.com/ZN8abc/')).toBeNull()
    redirects(['https://www.tiktok.com/@mrwardrobes'])
    expect(await resolveTikTokLink('https://vm.tiktok.com/ZN8abc/')).toBeNull()
    redirects(Array(10).fill('https://vm.tiktok.com/ZN8loop/'))
    expect(await resolveTikTokLink('https://vm.tiktok.com/ZN8abc/')).toBeNull()
    redirects([null])
    expect(await resolveTikTokLink('https://vm.tiktok.com/ZN8abc/')).toBeNull()
    // An address that isn't one can't throw out of a save
    redirects(['http://[bad'])
    expect(await resolveTikTokLink('https://vm.tiktok.com/ZN8abc/')).toBeNull()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('fetch failed'))),
    )
    expect(await resolveTikTokLink('https://vm.tiktok.com/ZN8abc/')).toBeNull()
  })
})
