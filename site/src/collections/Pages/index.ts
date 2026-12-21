import type { CollectionConfig } from 'payload'

import { authenticated } from '../../access/authenticated'
import { authenticatedOrPublished } from '../../access/authenticatedOrPublished'
import { layoutBlocks } from '../../blocks/layoutBlocks'
import { validateLayout } from '../../blocks/validateLayout'
import { hero } from '@/heros/config'
import { slugField } from 'payload'
import { populatePublishedAt } from '../../hooks/populatePublishedAt'
import { generatePreviewPath } from '../../utilities/generatePreviewPath'
import { revalidateDelete, revalidatePage } from './hooks/revalidatePage'
import { seoTab } from '@/core/fields/seo'
import { pagePath } from '../../utilities/pagePath'
import { setPath } from './hooks/setPath'

export const Pages: CollectionConfig<'pages'> = {
  slug: 'pages',
  access: {
    create: authenticated,
    delete: authenticated,
    read: authenticatedOrPublished,
    update: authenticated,
  },
  // This config controls what's populated by default when a page is referenced
  // https://payloadcms.com/docs/queries/select#defaultpopulate-collection-config-property
  // Type safe if the collection slug generic is passed to `CollectionConfig` - `CollectionConfig<'pages'>
  defaultPopulate: {
    title: true,
    slug: true,
    // A page in a folder is linked by its whole address (src/components/Link)
    path: true,
    folder: true,
    // So links to an unpublished document can be hidden (src/components/Link)
    _status: true,
  },
  admin: {
    defaultColumns: ['title', 'path', 'updatedAt'],
    livePreview: {
      url: ({ data, req }) =>
        generatePreviewPath({
          path: pagePath({ slug: data?.slug, folder: data?.folder }),
          collection: 'pages',
          req,
        }),
    },
    preview: (data, { req }) =>
      generatePreviewPath({
        path: pagePath({ slug: data?.slug as string, folder: data?.folder as 'convert' | null }),
        collection: 'pages',
        req,
      }),
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'breadcrumb',
      type: 'text',
      label: 'Breadcrumb label',
      required: true,
      admin: { description: 'The short name shown in the breadcrumb trail, e.g. “HEIC to JPG”.' },
    },
    {
      type: 'tabs',
      tabs: [
        {
          fields: [hero],
          label: 'Hero',
        },
        {
          fields: [
            {
              name: 'layout',
              type: 'blocks',
              label: 'Sections',
              labels: { singular: 'Section', plural: 'Sections' },
              blocks: layoutBlocks('pages'),
              validate: validateLayout,
              admin: {
                initCollapsed: true,
              },
            },
          ],
          label: 'Content',
        },
        seoTab,
      ],
    },
    {
      name: 'publishedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
      },
    },
    // Unique per path, not per slug (the path field below): /features and /convert/features can both exist
    slugField({ disableUnique: true }),
    {
      name: 'folder',
      type: 'select',
      options: [{ label: 'Convert (/convert/…)', value: 'convert' }],
      admin: {
        position: 'sidebar',
        description: 'Leave empty for a page at the top level, e.g. /features.',
      },
    },
    {
      // Set from the slug and folder on every save; unique, so a clash can't get past the check
      name: 'path',
      type: 'text',
      index: true,
      unique: true,
      admin: { hidden: true },
    },
  ],
  hooks: {
    afterChange: [revalidatePage],
    beforeChange: [populatePublishedAt, setPath],
    afterDelete: [revalidateDelete],
  },
  versions: {
    drafts: {
      autosave: {
        interval: 100, // We set this interval for optimal live preview
      },
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
}
