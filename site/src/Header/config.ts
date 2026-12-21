import type { GlobalConfig } from 'payload'

import { link } from '@/fields/link'

export const Header: GlobalConfig = {
  slug: 'header',
  access: {
    read: () => true,
  },
  admin: {
    description:
      'The logo comes from Site settings. The button on the right is "Open full app": only its label is used here (the address is the full app\'s, set by the site).',
  },
  fields: [
    {
      name: 'navItems',
      type: 'array',
      maxRows: 8,
      admin: { initCollapsed: true },
      fields: [
        link({ appearances: false }),
        {
          name: 'badge',
          type: 'text',
          admin: { description: 'Optional small tag after the label, such as "Soon".' },
        },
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
