import type { Block } from 'payload'

import { labelFields, sectionBase } from '../fields'

export const stepsBlock: Block = {
  slug: 'steps',
  interfaceName: 'StepsBlock',
  labels: { singular: 'Steps', plural: 'Steps sections' },
  fields: [
    ...sectionBase,
    ...labelFields({ headingRequired: false }),
    {
      name: 'steps',
      type: 'array',
      required: true,
      minRows: 1,
      admin: { initCollapsed: true },
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'body', type: 'textarea', required: true },
      ],
    },
  ],
}
