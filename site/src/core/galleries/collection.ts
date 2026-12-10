import type { CollectionConfig, CollectionSlug, Field } from 'payload'

import { slugField } from 'payload'

import { adminOnly } from '../access'
import { demoContent } from '../fields/demoContent'
import { seoTab } from '../fields/seo'
import { videos } from '../video/fields'

/** A collection whose records link to galleries, e.g. music's events: listed on the gallery. */
export type GalleryLink = {
  collection: CollectionSlug
  /** The relationship field on that collection that holds the gallery */
  on: string
  /** In the admin's sidebar, e.g. "Events showing this gallery." */
  description: string
}

/**
 * Galleries (the galleries module, src/core/modules.ts): sets of photos and videos with a page at
 * /gallery/[slug], browsed and filtered on the page with the Gallery index section, and dropped into
 * any page with the Gallery section. `linkedFrom` names the site's records that link to a gallery
 * (music's events), shown on the gallery's page and in its sidebar.
 */
export const galleriesCollection = ({
  linkedFrom = [],
}: { linkedFrom?: GalleryLink[] } = {}): CollectionConfig => ({
  slug: 'galleries',
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: () => true,
    update: adminOnly,
  },
  defaultPopulate: {
    title: true,
    slug: true,
    date: true,
    cover: true,
    images: true,
    categories: true,
    listed: true,
  },
  defaultSort: '-date',
  admin: {
    defaultColumns: ['title', 'date', 'categories', 'listed'],
    description:
      'Sets of photos and videos. Each has its own page, and the Gallery page lists them.',
    useAsTitle: 'title',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Gallery',
          fields: [
            { name: 'title', type: 'text', required: true },
            {
              type: 'row',
              fields: [
                {
                  name: 'date',
                  type: 'date',
                  admin: {
                    date: { pickerAppearance: 'dayOnly', displayFormat: 'd MMM yyyy' },
                    description:
                      'When the photos were taken. Sorts the Gallery page and its year filter.',
                    width: '50%',
                  },
                  defaultValue: () => new Date().toISOString(),
                  index: true,
                  required: true,
                },
                {
                  name: 'categories',
                  type: 'relationship',
                  admin: {
                    description: 'The filters this gallery shows under on the Gallery page.',
                    width: '50%',
                  },
                  hasMany: true,
                  relationTo: 'categories' as CollectionSlug,
                },
              ],
            },
            { name: 'description', type: 'textarea' },
            {
              name: 'images',
              type: 'upload',
              admin: {
                description:
                  'Drop photos here, or use "Create New" to upload several at once. Drag to reorder: the first is the cover unless you choose one.',
              },
              filterOptions: { mimeType: { contains: 'image/' } },
              hasMany: true,
              minRows: 1,
              relationTo: 'media' as CollectionSlug,
              required: true,
            },
            {
              name: 'cover',
              type: 'upload',
              admin: { description: 'Optional: the photo on its card. Defaults to the first one.' },
              filterOptions: { mimeType: { contains: 'image/' } },
              relationTo: 'media' as CollectionSlug,
            },
            {
              ...videos,
              admin: {
                description:
                  'Optional: videos shown beside the photos, after the first one (a YouTube link or an uploaded file).',
              },
            },
          ],
        },
        seoTab,
      ],
    },
    {
      name: 'listed',
      type: 'checkbox',
      admin: {
        description: 'Untick to keep it off the Gallery page, e.g. one only used inside a post.',
        position: 'sidebar',
      },
      defaultValue: true,
      label: 'Show on the Gallery page',
    },
    ...linkedFrom.map((link): Field => ({
      name: link.collection,
      type: 'join',
      admin: { description: link.description, position: 'sidebar' },
      collection: link.collection,
      on: link.on,
    })),
    demoContent,
    slugField(),
  ],
})
