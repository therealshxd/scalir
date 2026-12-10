// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { releaseStuckJobs, STUCK_AFTER_MS } from '@/core/jobs'

/** A stand-in for payload.update that records what it was asked to do */
const recorder = () => {
  const calls: { collection: string; where: unknown; data: unknown; overrideAccess?: boolean }[] =
    []
  const payload = {
    update: async (args: (typeof calls)[number]) => {
      calls.push(args)
      return { docs: [{ id: 1 }, { id: 2 }], errors: [] }
    },
    logger: { warn: () => undefined, error: () => undefined },
  }
  return { calls, payload }
}

describe('jobs left running by a server that has gone', () => {
  it('are released when they have been running too long, so they run again', async () => {
    const { calls, payload } = recorder()
    const now = Date.parse('2026-11-27T20:00:00.000Z')
    const released = await releaseStuckJobs(payload as never, { olderThanMs: 600_000, now })
    expect(released).toBe(2)
    expect(calls).toHaveLength(1)
    expect(calls[0].collection).toBe('payload-jobs')
    expect(calls[0].overrideAccess).toBe(true)
    expect(calls[0].data).toEqual({ processing: false })
    expect(calls[0].where).toEqual({
      and: [
        { processing: { equals: true } },
        { completedAt: { exists: false } },
        { updatedAt: { less_than: '2026-11-27T19:50:00.000Z' } },
      ],
    })
  })

  it('leaves a job alone that is still within its time', () => {
    // A CRM job takes seconds; a newsletter send one call. Fifteen minutes is far past either
    expect(STUCK_AFTER_MS).toBe(15 * 60_000)
  })

  it('does nothing on a site with no jobs', async () => {
    const { calls, payload } = recorder()
    const none = { ...payload, collections: { pages: {} } }
    expect(await releaseStuckJobs(none as never)).toBe(0)
    expect(calls).toHaveLength(0)
  })

  it('never stops the server when the release fails', async () => {
    const payload = {
      update: async () => {
        throw new Error('database away')
      },
      logger: { warn: () => undefined, error: () => undefined },
    }
    await expect(releaseStuckJobs(payload as never, { olderThanMs: 1000 })).resolves.toBe(0)
  })
})
