import type { Block } from 'payload'

import { iconField } from '@/fields/icon'

import { labelFields, sectionBase } from '../fields'

export const featureCardsBlock: Block = {
  slug: 'featureCards',
  interfaceName: 'FeatureCardsBlock',
  labels: { singular: 'Feature cards', plural: 'Feature cards sections' },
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
        { name: 'title', type: 'text', required: true },
        { name: 'body', type: 'richText', required: true },
        iconField({ admin: { description: 'Optional.' } }),
      ],
    },
  ],
}
