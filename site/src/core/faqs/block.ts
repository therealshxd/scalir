import type { Block, CollectionSlug, Field, PayloadRequest } from 'payload'

import { type FAQPlacement, faqPlacements } from './placements'

/**
 * The FAQ section for one collection's layout. Each question belongs to one page only, so the same
 * answer never appears twice on the site: the dropdown leaves out questions chosen on another page,
 * and saving checks it too, naming the page that has one (Payload's own message only lists ids).
 * Built per collection because the dropdown's filter has to know which kind of page it is on.
 * `header` replaces the heading and text with the site's own section header fields.
 */
export const faqBlock = ({
  collection,
  placesIn,
  header = [
    { name: 'heading', type: 'text' },
    { name: 'text', type: 'textarea' },
  ],
}: {
  /** The collection this layout belongs to */
  collection: CollectionSlug
  /** Every collection with FAQ sections (src/core/faqs/collections.ts) */
  placesIn: CollectionSlug[]
  /** The fields above the questions (default: heading and text) */
  header?: Field[]
}): Block => {
  const isThisPage = (p: FAQPlacement, id?: number | string) =>
    p.collection === collection && id !== undefined && String(p.id) === String(id)

  return {
    slug: 'faq',
    interfaceName: 'FAQBlock',
    labels: { singular: 'FAQ section', plural: 'FAQ sections' },
    fields: [
      ...header,
      {
        name: 'questions',
        type: 'relationship',
        relationTo: 'faqs' as CollectionSlug,
        hasMany: true,
        maxDepth: 0,
        filterOptions: async ({ id, req }) => {
          const elsewhere = [...(await faqPlacements(req, placesIn))]
            .filter(([, on]) => on.some((p) => !isThisPage(p, id)))
            .map(([faqId]) => faqId)
          return elsewhere.length ? { id: { not_in: elsewhere } } : true
        },
        validate: async (
          value: unknown,
          { id, req }: { id?: number | string; req: PayloadRequest },
        ) => {
          const placements = await faqPlacements(req, placesIn)
          for (const q of Array.isArray(value) ? value : []) {
            const faqId = q && typeof q === 'object' ? (q as { id: number | string }).id : q
            const other = (placements.get(faqId) || []).find((p) => !isThisPage(p, id))
            if (other) {
              const faq = (await req.payload.findByID({
                collection: 'faqs' as CollectionSlug,
                id: faqId,
                depth: 0,
                draft: true,
                req,
              })) as { question?: string } | null
              return `"${faq?.question || faqId}" is already on "${other.title}". Each question can only be on one page.`
            }
          }
          return true
        },
        admin: {
          description:
            'Choose from FAQs, in the order to show them. Questions already on another page aren’t listed. Unpublished questions are left out, and a section with none isn’t shown.',
        },
      },
      {
        name: 'openFirst',
        type: 'checkbox',
        label: 'Show the first answer open',
        defaultValue: false,
      },
      {
        name: 'anchor',
        type: 'text',
        label: 'Anchor ID',
        defaultValue: 'faqs',
        admin: { description: 'Links to "#faqs" scroll here.' },
      },
    ],
  }
}
