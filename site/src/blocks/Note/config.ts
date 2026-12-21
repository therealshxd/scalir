import type { Block } from 'payload'

import { sectionBase } from '../fields'

export const noteBlock: Block = {
  slug: 'note',
  interfaceName: 'NoteBlock',
  labels: { singular: 'Note', plural: 'Notes' },
  fields: [
    ...sectionBase,
    { name: 'body', type: 'richText', required: true },
    {
      name: 'tone',
      type: 'select',
      defaultValue: 'info',
      required: true,
      options: [
        { label: 'Information', value: 'info' },
        { label: 'Warning', value: 'warning' },
      ],
    },
  ],
}
