import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const found = { count: 26, rating: 4.9, reviews: [] }
const ok = () => Response.json(found)
const refused = (status: number) => () => Response.json({ error: 'x' }, { status })

/** A fresh visit (the answer is kept in the module) whose server gives these answers in turn */
const visit = async (...answers: (() => Response)[]) => {
  vi.resetModules()
  const server = vi.fn(async () => (answers.length > 1 ? answers.shift()! : answers[0])())
  vi.stubGlobal('fetch', server)
  const { askForReviews } = await import('@/core/reviews/ask')
  return { ask: askForReviews, server }
}

describe('Asking for the Google reviews', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('asks once for every page of a visit, also when two sections ask together', async () => {
    const { ask, server } = await visit(ok)
    expect(await Promise.all([ask(), ask()])).toEqual([found, found])
    expect(await ask()).toEqual(found)
    expect(server).toHaveBeenCalledTimes(1)
  })

  it('doesn’t ask again once the day’s lookups are used up', async () => {
    const { ask, server } = await visit(refused(429))
    expect(await ask()).toBeNull()
    expect(await ask()).toBeNull()
    expect(server).toHaveBeenCalledTimes(1)
  })

  it('asks again on the next page after any other failure', async () => {
    const { ask, server } = await visit(
      refused(502),
      () => {
        throw new TypeError('offline')
      },
      ok,
    )
    expect(await ask()).toBeNull()
    expect(await ask()).toBeNull()
    expect(await ask()).toEqual(found)
    expect(server).toHaveBeenCalledTimes(3)
  })

  it('asks again after an hour, so a page left open doesn’t keep old reviews', async () => {
    const { ask, server } = await visit(ok)
    await ask()
    vi.advanceTimersByTime(59 * 60_000)
    await ask()
    expect(server).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(2 * 60_000)
    await ask()
    expect(server).toHaveBeenCalledTimes(2)
  })
})
