// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { formatPay, isJobOpen } from '@/core/careers/jobs'
import { jobPath } from '@/core/careers/paths'
import { galleryPath } from '@/core/galleries/paths'
import { hasModule } from '@/core/modules'
import { toPhotoItems } from '@/core/photos/items'
import { coreTabs } from '@/core/settings/tabs'
import { isPlayable } from '@/core/video/videos'
import { youtubeId } from '@/core/video/youtube'
import type { Media } from '@/payload-types'
import { site } from '@/site.config'

describe('optional modules', () => {
  it('knows which modules the site has', () => {
    expect(hasModule('careers')).toBe(site.modules.includes('careers'))
    expect(hasModule('galleries')).toBe(site.modules.includes('galleries'))
  })

  it('gives Site settings a Features tab, and each module its own tab, only when it has them', () => {
    const labels = coreTabs().map((tab) => tab.label)
    expect(labels.includes('Features')).toBe(site.modules.length > 0)
    expect(labels.includes('Careers')).toBe(hasModule('careers'))
    expect(labels.includes('Galleries')).toBe(hasModule('galleries'))
  })

  it('puts galleries and jobs at their addresses', () => {
    expect(galleryPath({ slug: 'night-001' })).toBe('/gallery/night-001')
    expect(jobPath({ slug: 'site-manager' })).toBe('/careers/site-manager')
    expect(galleryPath({ slug: null })).toBeNull()
  })
})

describe('careers', () => {
  const day = 24 * 60 * 60 * 1000
  const job = { _status: 'published' as const, vacancyStatus: 'open' }

  it('keeps a job open until its closing day ends, while published and Open', () => {
    expect(isJobOpen(job)).toBe(true)
    expect(isJobOpen({ ...job, closingDate: new Date(Date.now() + day).toISOString() })).toBe(true)
    expect(isJobOpen({ ...job, closingDate: new Date(Date.now() - day).toISOString() })).toBe(false)
    expect(isJobOpen({ ...job, vacancyStatus: 'closed' })).toBe(false)
    expect(isJobOpen({ ...job, _status: 'draft' })).toBe(false)
  })

  it('writes pay the way people read it', () => {
    expect(formatPay({ min: 13.5, max: 15, period: 'hour' })).toBe('£13.50 – £15 per hour')
    expect(formatPay({ min: 28000, period: 'year' })).toBe('From £28,000 per year')
    expect(formatPay({ text: 'Confirmed at offer stage' })).toBe('Confirmed at offer stage')
  })
})

describe('photos and video', () => {
  it('turns uploads into photo items with their focal point, skipping what is missing', () => {
    const photo = {
      id: 1,
      url: '/api/media/file/a.jpg',
      alt: 'A photo',
      width: 800,
      height: 600,
      focalX: 30,
      focalY: 70,
      updatedAt: '2026-10-22T00:00:00.000Z',
    } as Media
    const [item] = toPhotoItems([photo, 2, null])
    expect(toPhotoItems([photo, 2, null])).toHaveLength(1)
    expect(item).toMatchObject({ alt: 'A photo', position: '30% 70%', width: 800 })
    expect(item.src).toContain('/api/media/file/a.jpg?')
  })

  it('reads YouTube links and knows what can play', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://example.com/video')).toBeNull()
    expect(isPlayable({ source: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ', title: 'A' })).toBe(
      true,
    )
    expect(isPlayable({ source: 'upload', file: 3, title: 'Not loaded' })).toBe(false)
  })
})
