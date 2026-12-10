// @vitest-environment node
import { revalidateTag } from 'next/cache'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { clearCachedGlobals } from '@/core/hooks'

vi.mock('next/cache', () => ({ revalidateTag: vi.fn() }))

afterEach(() => vi.mocked(revalidateTag).mockReset())

describe('clearing the cached globals after a seed', () => {
  it('expires every cached global straight away', () => {
    clearCachedGlobals()
    expect(revalidateTag).toHaveBeenCalledWith('globals', { expire: 0 })
  })

  it('does nothing outside Next, as when a seed runs from the terminal', () => {
    vi.mocked(revalidateTag).mockImplementation(() => {
      throw new Error('Invariant: static generation store missing')
    })
    expect(() => clearCachedGlobals()).not.toThrow()
  })
})
