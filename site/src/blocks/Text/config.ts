import type { Block } from 'payload'

import { link } from '@/fields/link'

import { actionLinksField, badgeField, labelFields, sectionBase } from '../fields'

export const textBlock: Block = {
  slug: 'text',
  interfaceName: 'TextBlock',
  labels: { singular: 'Text section', plural: 'Text sections' },
  fields: [
    ...sectionBase,
    ...labelFields({ headingRequired: false }),
    badgeField,
    {
      name: 'body',
      type: 'richText',
      required: true,
      admin: { description: 'Paragraphs, bullet lists, links and inline code.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          admin: { width: '50%', description: 'Optional. Its alt text is set on the media item.' },
        },
        {
          name: 'imageSide',
          type: 'select',
          defaultValue: 'right',
          options: [
            { label: 'Right of the text', value: 'right' },
            { label: 'Left of the text', value: 'left' },
          ],
          admin: { width: '50%', condition: (_, sibling) => Boolean(sibling?.image) },
        },
      ],
    },
    actionLinksField(link({ appearances: false })),
    {
      name: 'caption',
      type: 'text',
      admin: { condition: (_, sibling) => Boolean(sibling?.image) },
    },
  ],
}
