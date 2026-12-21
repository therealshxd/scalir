import type { Block } from 'payload'

import { labelFields, sectionBase } from '../fields'

export const comparisonBlock: Block = {
  slug: 'comparison',
  interfaceName: 'ComparisonBlock',
  labels: { singular: 'Comparison', plural: 'Comparisons' },
  fields: [
    ...sectionBase,
    ...labelFields(),
    { name: 'competitorName', type: 'text', required: true },
    {
      name: 'rows',
      type: 'array',
      required: true,
      minRows: 1,
      admin: { initCollapsed: true },
      fields: [
        { name: 'feature', type: 'text', required: true },
        { name: 'scalir', type: 'text', required: true, label: 'Scalir' },
        { name: 'other', type: 'text', required: true, label: 'Other tool' },
      ],
    },
    { name: 'verdict', type: 'textarea', admin: { rows: 3 } },
  ],
}
