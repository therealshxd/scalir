import { describe, expect, it } from 'vitest'

import { findRoadmap, groupByStatus, roadmapWhere, type RoadmapEntry } from '@/blocks/Roadmap/query'

const item = (id: number, status: RoadmapEntry['status'], app: RoadmapEntry['app'] = 'scalir'): RoadmapEntry => ({
  id,
  title: `Item ${id}`,
  status,
  app,
})

// Entries as the collection returns them: in admin order (_order)
const all = [
  item(1, 'later'),
  item(2, 'shipped', 'image-optimiser'),
  item(3, 'next', 'pdf-compressor'),
  item(4, 'shipped'),
  item(5, 'in-progress'),
  item(6, 'next'),
]

// A stand-in for payload.find that applies the where the block builds
const fakeFind = (calls: unknown[] = []) => async (args: { where: ReturnType<typeof roadmapWhere>; sort: string }) => {
  calls.push(args)
  const w = args.where as { status?: { in: string[] }; app?: { equals: string } }
  return {
    docs: all.filter(
      (i) => (!w.status || w.status.in.includes(i.status)) && (!w.app || w.app.equals === i.app),
    ),
  }
}

describe('roadmap query', () => {
  it('builds no filter for no statuses and all apps, and drops unknown statuses', () => {
    expect(roadmapWhere([], 'all')).toEqual({})
    expect(roadmapWhere(null, null)).toEqual({})
    expect(roadmapWhere(['next', 'bogus'], 'image-optimiser')).toEqual({
      status: { in: ['next'] },
      app: { equals: 'image-optimiser' },
    })
  })

  it('filters by the chosen statuses and app, sorted by the admin order', async () => {
    const calls: { sort: string }[] = []
    const groups = await findRoadmap(fakeFind(calls) as never, { statuses: ['shipped', 'next'], app: 'all' })
    expect(calls[0].sort).toBe('_order')
    expect(groups.map((g) => g.status)).toEqual(['shipped', 'next'])
    expect(groups[0].items.map((i) => i.id)).toEqual([2, 4])

    const one = await findRoadmap(fakeFind() as never, { statuses: [], app: 'image-optimiser' })
    expect(one.flatMap((g) => g.items.map((i) => i.id))).toEqual([2])
  })

  it('orders groups by status, keeps entries in admin order within one, and leaves empty groups out', () => {
    const groups = groupByStatus(all)
    expect(groups.map((g) => g.status)).toEqual(['shipped', 'in-progress', 'next', 'later'])
    expect(groups[2].items.map((i) => i.id)).toEqual([3, 6])
    expect(groupByStatus(all, ['later']).map((g) => g.status)).toEqual(['later'])
    expect(groupByStatus([], [])).toEqual([])
  })
})
