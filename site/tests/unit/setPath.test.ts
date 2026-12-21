import { describe, expect, it, vi } from 'vitest'

import { buildPath } from '@/collections/Pages/hooks/setPath'

const finder = (docs: { id: number; title: string }[]) =>
  vi.fn(async () => ({ docs }))

describe('buildPath', () => {
  it('sets the path from slug and folder', async () => {
    const find = finder([])
    expect(await buildPath({ slug: 'features' }, undefined, find)).toBe('/features')
    expect(await buildPath({ slug: 'heic', folder: 'convert' }, undefined, find)).toBe(
      '/convert/heic',
    )
    expect(await buildPath({ slug: 'home' }, undefined, find)).toBe('/')
  })

  it('refuses reserved paths before it looks at the database', async () => {
    const find = finder([])
    await expect(buildPath({ slug: 'convert' }, undefined, find)).rejects.toThrow(
      /used by the convert folder/,
    )
    await expect(buildPath({ slug: 'admin' }, undefined, find)).rejects.toThrow(/reserved/)
    expect(find).not.toHaveBeenCalled()
  })

  it('refuses a path another page has, naming that page', async () => {
    const find = finder([{ id: 7, title: 'HEIC to JPG' }])
    await expect(
      buildPath({ slug: 'heic-to-jpg', folder: 'convert' }, 9, find),
    ).rejects.toThrow(/“HEIC to JPG”/)
  })

  it('leaves out the page itself when it looks for another', async () => {
    const find = finder([])
    await buildPath({ slug: 'features' }, 3, find)
    expect(find).toHaveBeenCalledWith('/features', 3)
  })
})
