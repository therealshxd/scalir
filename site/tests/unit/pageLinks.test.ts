import { expect, test } from 'vitest'

import { hrefFor } from '@/components/Link'

const ref = (value: Record<string, unknown>) => ({ relationTo: 'pages' as const, value })

test('links to a page use its whole address, folder included', () => {
  expect(hrefFor(ref({ slug: 'heic-to-jpg', path: '/convert/heic-to-jpg' }))).toBe(
    '/convert/heic-to-jpg',
  )
  expect(hrefFor(ref({ slug: 'heic-to-jpg', folder: 'convert' }))).toBe('/convert/heic-to-jpg')
  expect(hrefFor(ref({ slug: 'home', path: '/' }))).toBe('/')
  expect(hrefFor(ref({ slug: 'features', _status: 'draft' }))).toBeNull()
})
