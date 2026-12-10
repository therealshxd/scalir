import type { GlobalConfig } from 'payload'

import { link } from '@/fields/link'
import { site } from '@/site.config'

export const Footer: GlobalConfig = {
  slug: 'footer',
  access: {
    read: () => true,
  },
  admin: {
    description: 'The logo, phone, email addresses and address come from Site settings.',
  },
  fields: [
    {
      name: 'strapline',
      type: 'textarea',
      admin: { rows: 2, description: 'Line breaks are kept.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'exploreHeading', type: 'text', defaultValue: 'Explore', admin: { width: '50%' } },
      ],
    },
    {
      name: 'exploreLinks',
      type: 'array',
      admin: { initCollapsed: true },
      fields: [link({ appearances: false })],
    },
    { name: 'contactHeading', type: 'text', defaultValue: 'Contact' },
    {
      name: 'legalLinks',
      type: 'array',
      admin: { initCollapsed: true, description: 'Privacy policy, terms and similar.' },
      fields: [link({ appearances: false })],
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
