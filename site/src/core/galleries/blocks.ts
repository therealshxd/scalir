import type { Block, CollectionSlug, Field } from 'payload'

/**
 * Gallery: one gallery on a page (or inside a post), as its photos with a button to the rest, or as
 * a card linking to it. Choose an existing gallery, or create one with the + button. `first` puts
 * the site's own fields at the top, e.g. "Hide this section".
 */
export const galleryBlock = ({ first = [] }: { first?: Field[] } = {}): Block => ({
  slug: 'gallery',
  interfaceName: 'GalleryBlock',
  fields: [
    ...first,
    {
      name: 'gallery',
      type: 'relationship',
      admin: { description: 'Choose a gallery, or create one with the + button.' },
      relationTo: 'galleries' as CollectionSlug,
      required: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'display',
          type: 'radio',
          admin: { layout: 'horizontal', width: '50%' },
          defaultValue: 'photos',
          options: [
            { label: 'Photos', value: 'photos' },
            { label: 'Card linking to it', value: 'card' },
          ],
          required: true,
        },
        {
          name: 'limit',
          type: 'number',
          admin: {
            condition: (_, siblingData) => siblingData?.display !== 'card',
            description: 'How many photos to show, with a button through to the rest.',
            width: '50%',
          },
          defaultValue: 12,
          min: 1,
        },
      ],
    },
    {
      name: 'heading',
      type: 'text',
      admin: {
        condition: (_, siblingData) => siblingData?.display !== 'card',
        description: 'Defaults to the gallery’s title.',
      },
    },
  ],
  labels: { singular: 'Gallery', plural: 'Galleries' },
})

/**
 * Gallery index: every gallery ticked "Show on the Gallery page", newest first, with category and
 * year filters. No settings: galleries are managed in Galleries.
 */
export const galleryIndexBlock = ({ first = [] }: { first?: Field[] } = {}): Block => ({
  slug: 'galleryIndex',
  interfaceName: 'GalleryIndexBlock',
  fields: [...first],
  labels: { singular: 'Gallery index', plural: 'Gallery indexes' },
})
