import type { GlobalConfig } from 'payload'

import { link } from '@/fields/link'

export const Header: GlobalConfig = {
  slug: 'header',
  access: {
    read: () => true,
  },
  admin: {
    description: 'The logo comes from Site settings.',
  },
  fields: [
    {
      name: 'navItems',
      type: 'array',
      maxRows: 8,
      admin: { initCollapsed: true },
      fields: [
        link({ appearances: false }),
      ],
    },
    {
      name: 'cta',
      type: 'group',
      label: 'Call-to-action button',
      fields: [link({ appearances: ['brand', 'heroOutline'] })],
    },
  ],
}
