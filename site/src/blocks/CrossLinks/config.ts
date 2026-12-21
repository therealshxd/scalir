import type { Block } from 'payload'

import { link } from '@/fields/link'

import { labelFields, sectionBase } from '../fields'

export const crossLinksBlock: Block = {
  slug: 'crossLinks',
  interfaceName: 'CrossLinksBlock',
  labels: { singular: 'Related links', plural: 'Related links sections' },
  fields: [
    ...sectionBase,
    ...labelFields(),
    {
      name: 'links',
      type: 'array',
      required: true,
      minRows: 1,
      admin: { initCollapsed: true },
      fields: [
        link({ appearances: false }),
        { name: 'blurb', type: 'text', label: 'Short description' },
      ],
    },
  ],
}
