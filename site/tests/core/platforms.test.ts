// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { brandPaths, socialPlatforms } from '@/core/platforms'

describe('social platforms', () => {
  it('draws each brand with its own mark; only a plain website has a generic icon', () => {
    for (const { icon, value } of socialPlatforms) {
      if (value === 'website') expect(icon).toBe('globe')
      else expect(brandPaths).toHaveProperty(icon)
    }
  })
})
