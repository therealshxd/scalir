import type { Block } from 'payload'

import { labelFields, sectionBase } from '../fields'

export const codeBlock: Block = {
  slug: 'code',
  interfaceName: 'CodeBlock',
  labels: { singular: 'Code', plural: 'Code sections' },
  fields: [
    ...sectionBase,
    ...labelFields({ headingRequired: false }),
    { name: 'intro', type: 'textarea', admin: { rows: 3 } },
    { name: 'code', type: 'code', required: true, admin: { language: 'shell' } },
    {
      name: 'language',
      type: 'text',
      label: 'Language label',
      admin: { description: 'Shown to screen readers, such as "Shell" or "YAML".' },
    },
    {
      type: 'row',
      fields: [
        { name: 'copyLabel', type: 'text', defaultValue: 'Copy', required: true, admin: { width: '50%' } },
        { name: 'copiedLabel', type: 'text', defaultValue: 'Copied', required: true, admin: { width: '50%' } },
      ],
    },
  ],
}
