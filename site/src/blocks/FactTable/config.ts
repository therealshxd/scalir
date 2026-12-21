import type { Block } from 'payload'

import { labelFields, sectionBase } from '../fields'

export const factTableBlock: Block = {
  slug: 'factTable',
  interfaceName: 'FactTableBlock',
  labels: { singular: 'Fact table', plural: 'Fact tables' },
  fields: [
    ...sectionBase,
    ...labelFields(),
    {
      name: 'columns',
      type: 'array',
      required: true,
      minRows: 2,
      admin: {
        initCollapsed: true,
        description:
          'Column headings, in order. The first column holds each row\'s name; leave its label empty to keep it out of sight.',
      },
      fields: [{ name: 'label', type: 'text' }],
    },
    {
      name: 'rows',
      type: 'array',
      required: true,
      minRows: 1,
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'cells',
          type: 'array',
          required: true,
          minRows: 1,
          admin: { description: 'One cell per column, in the same order.' },
          fields: [{ name: 'text', type: 'text', required: true }],
        },
      ],
    },
  ],
}
