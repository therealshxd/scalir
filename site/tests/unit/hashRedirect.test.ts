import { describe, expect, it } from 'vitest'

import { hashRedirectScript, hashTarget } from '@/utilities/hashRedirect'

describe('hashTarget', () => {
  it('turns a hash route into a path', () => {
    expect(hashTarget('#/features')).toBe('/features')
    expect(hashTarget('#/convert/heic-to-jpg')).toBe('/convert/heic-to-jpg')
    expect(hashTarget('#features')).toBe('/features')
  })
  it('ignores anything else', () => {
    expect(hashTarget('')).toBeNull()
    expect(hashTarget('#')).toBeNull()
    expect(hashTarget('#/')).toBeNull()
    expect(hashTarget('#//evil.example')).toBeNull()
    expect(hashTarget('#javascript:alert(1)')).toBeNull()
  })
  it('runs in the browser as a script', () => {
    const location = { hash: '#/features', replace: (to: string) => (location.to = to), to: '' }
    new Function('location', hashRedirectScript)(location)
    expect(location.to).toBe('/features')
    const other = { hash: '#top', replace: () => { throw new Error('no') }, to: '' }
    new Function('location', hashRedirectScript)(other)
  })
})
