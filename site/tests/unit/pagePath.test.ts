import { describe, expect, it } from 'vitest'

import {
  RESERVED_SLUGS,
  checkPagePath,
  pagePath,
  pathTakenMessage,
} from '@/utilities/pagePath'

describe('pagePath', () => {
  it('builds the path from the slug and folder', () => {
    expect(pagePath({ slug: 'home' })).toBe('/')
    expect(pagePath({ slug: 'features' })).toBe('/features')
    expect(pagePath({ slug: 'heic-to-jpg', folder: 'convert' })).toBe('/convert/heic-to-jpg')
    expect(pagePath({ slug: '' })).toBeNull()
    expect(pagePath({ slug: null })).toBeNull()
    expect(pagePath({ slug: 'features', folder: null })).toBe('/features')
  })
})

describe('checkPagePath', () => {
  it('refuses the paths other services own, with a clear message', () => {
    for (const slug of ['apps', 'admin', 'api', 'next', 'convert']) {
      expect(RESERVED_SLUGS).toContain(slug)
      expect(checkPagePath({ slug })).toMatch(/reserved/i)
    }
    expect(checkPagePath({ slug: 'convert' })).toMatch(/convert folder/)
  })

  it('refuses a reserved slug without a folder, but not inside one', () => {
    expect(checkPagePath({ slug: 'api', folder: null })).not.toBeNull()
    expect(checkPagePath({ slug: 'app' })).toBeNull()
    expect(checkPagePath({ slug: 'api', folder: 'convert' })).toBeNull()
  })

  it('accepts ordinary paths', () => {
    expect(checkPagePath({ slug: 'home' })).toBeNull()
    expect(checkPagePath({ slug: 'features' })).toBeNull()
    expect(checkPagePath({ slug: 'heic-to-jpg', folder: 'convert' })).toBeNull()
  })
})

describe('pathTakenMessage', () => {
  it('names the other page', () => {
    expect(pathTakenMessage('/convert/heic-to-jpg', 'HEIC to JPG')).toBe(
      'The address /convert/heic-to-jpg is already used by the page “HEIC to JPG”.',
    )
  })
})

describe('requestPath', () => {
  it('joins and decodes the catch-all segments', async () => {
    const { requestPath } = await import('@/utilities/pagePath')
    expect(requestPath(undefined)).toBe('/')
    expect(requestPath([])).toBe('/')
    expect(requestPath(['features'])).toBe('/features')
    expect(requestPath(['convert', 'heic-to-jpg'])).toBe('/convert/heic-to-jpg')
    expect(requestPath(['caf%C3%A9'])).toBe('/café')
  })
})
