import type { Block } from 'payload'

import { labelFields, sectionBase } from '../fields'

export const formatsBlock: Block = {
  slug: 'formats',
  interfaceName: 'FormatsBlock',
  labels: { singular: 'Formats', plural: 'Formats sections' },
  fields: [
    ...sectionBase,
    ...labelFields(),
    {
      type: 'row',
      fields: [
        { name: 'inputLabel', type: 'text', defaultValue: 'Input', required: true, admin: { width: '50%' } },
        { name: 'outputLabel', type: 'text', defaultValue: 'Output', required: true, admin: { width: '50%' } },
      ],
    },
    {
      name: 'inputFormats',
      type: 'array',
      admin: { initCollapsed: true },
      fields: [{ name: 'format', type: 'text', required: true }],
    },
    {
      name: 'outputFormats',
      type: 'array',
      admin: { initCollapsed: true },
      fields: [{ name: 'format', type: 'text', required: true }],
    },
    { name: 'note', type: 'textarea', admin: { rows: 2 } },
  ],
}
