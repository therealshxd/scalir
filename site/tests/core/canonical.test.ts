import { afterEach, describe, expect, it, vi } from 'vitest'

// The site's setting, switched per test
const site = vi.hoisted(() => ({ trailingSlash: false as boolean | undefined }))
vi.mock('@/site.config', () => ({ site }))

import { canonicalPath } from '@/core/canonical'

describe('Canonical paths', () => {
  afterEach(() => {
    site.trailingSlash = false
  })

  it('write a page with its slash only on a site that uses them', () => {
    expect(canonicalPath('/about')).toBe('/about')
    site.trailingSlash = true
    expect(canonicalPath('/about')).toBe('/about/')
    expect(canonicalPath('/blog/page/2')).toBe('/blog/page/2/')
    expect(canonicalPath('/about/')).toBe('/about/')
    expect(canonicalPath('/')).toBe('/')
  })

  it('leave files, queries, fragments and other sites alone', () => {
    site.trailingSlash = true
    expect(canonicalPath('/sitemap.xml')).toBe('/sitemap.xml')
    expect(canonicalPath('/search?q=wardrobes')).toBe('/search?q=wardrobes')
    expect(canonicalPath('/about#team')).toBe('/about#team')
    expect(canonicalPath('https://example.com/about')).toBe('https://example.com/about')
  })
})
