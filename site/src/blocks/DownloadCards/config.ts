import type { Block } from 'payload'

import { link } from '@/fields/link'

import { badgeField, labelFields, sectionBase } from '../fields'

export const downloadCardsBlock: Block = {
  slug: 'downloadCards',
  interfaceName: 'DownloadCardsBlock',
  labels: { singular: 'Download cards', plural: 'Download cards sections' },
  fields: [
    ...sectionBase,
    ...labelFields({ headingRequired: false }),
    {
      name: 'cards',
      type: 'array',
      required: true,
      minRows: 1,
      admin: { initCollapsed: true },
      fields: [
        badgeField,
        { name: 'platform', type: 'text', required: true },
        { name: 'label', type: 'text', required: true },
        {
          name: 'filePattern',
          type: 'text',
          admin: { description: 'File types and system, such as ".AppImage · .deb · .rpm".' },
        },
        link({
          appearances: false,
          overrides: {
            admin: {
              hideGutter: true,
              description:
                'The latest GitHub release asset, or a page. The link label is the button text.',
            },
          },
        }),
        { name: 'note', type: 'text' },
      ],
    },
  ],
}
