// @vitest-environment node
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

import { describe, expect, it, vi } from 'vitest'

const source = readFileSync(path.resolve(__dirname, '../../public/sw.js'), 'utf8')

/** Runs public/sw.js against a fake worker scope and returns what it did. */
async function run(cacheNames: string[], windows: string[], origin = 'https://scalir.org') {
  const listeners: Record<string, (event: unknown) => void> = {}
  const deleted: string[] = []
  const navigated: string[] = []
  const unregister = vi.fn(async () => true)
  const skipWaiting = vi.fn()
  const scope = {
    addEventListener: (type: string, fn: (event: unknown) => void) => (listeners[type] = fn),
    skipWaiting,
    location: new URL(`${origin}/sw.js`),
    registration: { scope: `${origin}/`, unregister },
    caches: {
      keys: async () => cacheNames,
      delete: async (name: string) => (deleted.push(name), true),
    },
    clients: {
      matchAll: async () =>
        windows.map((url) => ({ url, navigate: async (to: string) => navigated.push(to) })),
    },
  }
  vm.runInNewContext(source, { self: scope, URL, Promise })
  listeners.install({ waitUntil: () => undefined })
  let pending: Promise<unknown> = Promise.resolve()
  listeners.activate({ waitUntil: (p: Promise<unknown>) => (pending = p) })
  await pending
  return { deleted, navigated, unregister, skipWaiting }
}

describe('public/sw.js (the clean-up worker)', () => {
  const names = ['workbox-precache-v2-https://scalir.org/', 'workbox-runtime-https://scalir.org/', 'other']

  it('takes over at once and unregisters itself', async () => {
    const { skipWaiting, unregister } = await run([], [])
    expect(skipWaiting).toHaveBeenCalled()
    expect(unregister).toHaveBeenCalled()
  })

  it('deletes every cache', async () => {
    const { deleted } = await run(names, [])
    expect(deleted.sort()).toEqual([...names].sort())
  })

  it('reloads every open page', async () => {
    const { navigated } = await run(names, ['https://scalir.org/', 'https://scalir.org/features'])
    expect(navigated).toEqual(['https://scalir.org/', 'https://scalir.org/features'])
  })
})
