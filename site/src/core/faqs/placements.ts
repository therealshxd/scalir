import type { CollectionSlug, PayloadRequest } from 'payload'

export type FAQPlacement = {
  collection: CollectionSlug
  id: number | string
  title: string
}

type Layout = { blockType?: string; questions?: unknown[] | null }[] | null | undefined

const idOf = (value: unknown) =>
  value && typeof value === 'object' ? (value as { id: number | string }).id : value

/**
 * Where each FAQ is used: every page (in `collections`) whose FAQ sections choose it, in the
 * published version or the latest draft. A question belongs to one page only, so this is what the
 * FAQ section's dropdown leaves out and what the FAQs list shows as "Shown on". Read from the pages
 * themselves, so it can't drift out of step; worked out once per request.
 */
export const faqPlacements = (
  req: PayloadRequest,
  collections: CollectionSlug[],
): Promise<Map<number | string, FAQPlacement[]>> => {
  const cached = req.context.faqPlacements as
    Promise<Map<number | string, FAQPlacement[]>> | undefined
  if (cached) return cached

  const work = (async () => {
    const placements = new Map<number | string, FAQPlacement[]>()
    for (const collection of collections) {
      for (const draft of [false, true]) {
        const { docs } = await req.payload.find({
          collection,
          draft,
          depth: 0,
          pagination: false,
          select: { title: true, layout: true } as never,
          req,
        })
        for (const doc of docs as unknown as { id: number; title: string; layout?: Layout }[]) {
          for (const block of doc.layout || []) {
            if (block.blockType !== 'faq') continue
            for (const question of block.questions || []) {
              const faqId = idOf(question) as number | string
              const list = placements.get(faqId) || []
              if (!list.some((p) => p.collection === collection && p.id === doc.id)) {
                list.push({ collection, id: doc.id, title: doc.title })
              }
              placements.set(faqId, list)
            }
          }
        }
      }
    }
    return placements
  })()
  req.context.faqPlacements = work
  return work
}
