import type { CollectionConfig, CollectionSlug, Field } from 'payload'

import { adminOnly, isAdmin } from '../access'
import { lexicalWithout } from '../editor'
import { faqPlacements } from './placements'

// Answers use the site's editor without images: an answer is also turned into plain text for
// search engines (FAQPage data and llms.txt)
const answerEditor = lexicalWithout('upload')

type Options = {
  /** The collections whose pages have FAQ sections, e.g. ['pages'] */
  placesIn: CollectionSlug[]
  /** Hidden in the admin (a site that doesn't use FAQs: the tables stay) */
  hidden?: boolean
  /** Help under the Topic field, when the site's topics mean something else */
  topicDescription?: string
}

/**
 * FAQs: each question is written here and chosen in one page's FAQ section; once chosen it can't be
 * chosen on another page, so no answer is repeated across the site and each page can mark up its
 * own FAQPage. "Shown on" is worked out from the pages.
 */
export const faqsCollection = ({
  placesIn,
  hidden,
  topicDescription = 'What it’s about, e.g. Tickets. Helps find it when choosing questions.',
}: Options): CollectionConfig => ({
  slug: 'faqs',
  labels: { singular: 'FAQ', plural: 'FAQs' },
  orderable: true,
  access: {
    create: adminOnly,
    delete: adminOnly,
    // Published questions for everyone, drafts too for admins
    read: ({ req: { user } }) => (isAdmin(user) ? true : { _status: { equals: 'published' } }),
    update: adminOnly,
  },
  admin: {
    useAsTitle: 'question',
    defaultColumns: ['question', 'topic', 'shownOn', '_status'],
    description:
      'Write each question here, then choose it in one page’s FAQ section. A question can only be on one page.',
    hidden,
  },
  fields: [
    { name: 'question', type: 'text', required: true },
    {
      name: 'topic',
      type: 'relationship',
      relationTo: 'faq-topics' as CollectionSlug,
      admin: { description: topicDescription },
    },
    {
      name: 'shownOn',
      type: 'text',
      label: 'Shown on',
      virtual: true,
      admin: {
        readOnly: true,
        description: 'The page whose FAQ section uses this question.',
      },
      hooks: {
        afterRead: [
          // Admin only: the site never needs it, and it reads every page
          async ({ data, req }) => {
            if (!isAdmin(req.user) || !data?.id) return undefined
            const on = (await faqPlacements(req, placesIn)).get(data.id) || []
            const label = (slug: CollectionSlug) => {
              const singular = req.payload.collections[slug]?.config.labels?.singular
              return typeof singular === 'string' ? singular : 'Page'
            }
            return on.map((p) => `${label(p.collection)}: ${p.title}`).join(', ') || 'Not used yet'
          },
        ],
      },
    },
    {
      name: 'answer',
      type: 'richText',
      required: true,
      editor: answerEditor,
    },
  ],
  versions: { drafts: true, maxPerDoc: 20 },
})

/**
 * The FAQ "Topic" dropdown. A site can add fields and hooks (the service boilerplate links a topic
 * to each service).
 */
export const faqTopicsCollection = ({
  hidden,
  description = 'The topics in the FAQ topic dropdown, in this order (drag to reorder).',
  fields = [],
  hooks,
}: {
  hidden?: boolean
  /** The list's help text in the admin */
  description?: string
  fields?: Field[]
  hooks?: CollectionConfig['hooks']
} = {}): CollectionConfig => ({
  slug: 'faq-topics',
  labels: { singular: 'FAQ topic', plural: 'FAQ topics' },
  orderable: true,
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: () => true,
    update: adminOnly,
  },
  admin: {
    useAsTitle: 'name',
    description,
    hidden,
  },
  fields: [{ name: 'name', type: 'text', required: true }, ...fields],
  hooks,
})
