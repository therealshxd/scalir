import type { Where } from 'payload'

import { roadmapStatuses, type RoadmapApp, type RoadmapStatus } from '@/collections/RoadmapItems'

// What a Roadmap section shows: the entries with the chosen statuses (none chosen: every status)
// and app (none chosen: every app), in their admin order, then grouped by status in the order the
// statuses are listed in src/collections/RoadmapItems.ts.

export type RoadmapEntry = {
  id: number | string
  title: string
  description?: unknown
  status: RoadmapStatus
  app: RoadmapApp
  shippedIn?: string | null
}

export type RoadmapGroup = { status: RoadmapStatus; items: RoadmapEntry[] }

type Find = (args: {
  collection: 'roadmap-items'
  depth: 0
  limit: number
  pagination: false
  sort: '_order'
  where: Where
}) => Promise<{ docs: unknown[] }>

const known = new Set<string>(roadmapStatuses.map((s) => s.value))

export function roadmapWhere(statuses?: string[] | null, app?: string | null): Where {
  const chosen = (statuses ?? []).filter((s) => known.has(s))
  const where: Where = {}
  if (chosen.length) where.status = { in: chosen }
  if (app && app !== 'all') where.app = { equals: app }
  return where
}

/** Entries grouped by status: statuses in the fixed order, entries in admin order, empty groups left out */
export const groupByStatus = (items: RoadmapEntry[], statuses?: string[] | null): RoadmapGroup[] => {
  const chosen = new Set((statuses ?? []).filter((s) => known.has(s)))
  return roadmapStatuses
    .filter((s) => !chosen.size || chosen.has(s.value))
    .map((s) => ({ status: s.value, items: items.filter((i) => i.status === s.value) }))
    .filter((g) => g.items.length)
}

export async function findRoadmap(
  find: Find,
  { statuses, app }: { statuses?: string[] | null; app?: string | null },
): Promise<RoadmapGroup[]> {
  const { docs } = await find({
    collection: 'roadmap-items',
    depth: 0,
    limit: 500,
    pagination: false,
    sort: '_order',
    where: roadmapWhere(statuses, app),
  })
  return groupByStatus(docs as RoadmapEntry[], statuses)
}
