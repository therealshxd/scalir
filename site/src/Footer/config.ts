import type { GlobalConfig } from 'payload'

import { link } from '@/fields/link'
import { site } from '@/site.config'

export const Footer: GlobalConfig = {
  slug: 'footer',
  access: {
    read: () => true,
  },
  admin: {
    description: 'The logo comes from Site settings.',
  },
  fields: [
    {
      name: 'strapline',
      type: 'textarea',
      admin: { rows: 2, description: 'Line breaks are kept.' },
    },
    {
      name: 'columns',
      type: 'array',
      label: 'Link columns',
      maxRows: 5,
      admin: { initCollapsed: true, description: 'Each column has a heading and a list of links.' },
      fields: [
        { name: 'heading', type: 'text', required: true },
        {
          name: 'links',
          type: 'array',
          admin: { initCollapsed: true },
          fields: [link({ appearances: false })],
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'copyright',
          type: 'text',
          defaultValue: `© {year} ${site.legalName}. All rights reserved.`,
          admin: { width: '50%', description: '{year} becomes the current year.' },
        },
        { name: 'bottomLine', type: 'text', admin: { width: '50%' } },
      ],
    },
  ],
}
