import { describe, expect, it } from 'vitest'

import { fileUrl } from '@/core/fileUrl'
import { samePath, withoutSlash } from '@/core/paths'

describe('paths with or without the trailing slash', () => {
  it('compares them as the same page', () => {
    expect(samePath('/unsubscribe', '/unsubscribe/')).toBe(true)
    expect(samePath('/privacy-policy/', '/privacy-policy')).toBe(true)
    expect(samePath('/unsubscribe', '/unsubscribe-me')).toBe(false)
    expect(withoutSlash('/')).toBe('/')
  })
})

describe('file addresses', () => {
  it('drop the slash Payload adds, keeping the query', () => {
    expect(fileUrl('/api/media/file/photo.jpg/')).toBe('/api/media/file/photo.jpg')
    expect(fileUrl('/api/media/file/photo.jpg/?2026')).toBe('/api/media/file/photo.jpg?2026')
    expect(fileUrl('/')).toBe('/')
    expect(fileUrl(null)).toBeNull()
  })
})
