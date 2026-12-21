import type { Block } from 'payload'

import { roadmapApps, roadmapStatuses } from '@/collections/RoadmapItems'
import { anchorField, hideSectionField, sectionHeaderFields } from '@/fields/section'

// The Roadmap section: entries from Roadmap items, grouped by status. Choose which statuses and
// which app it shows (Home shows "Next"; /roadmap shows everything). Rendered by Component.tsx.
export const roadmapBlock: Block = {
  slug: 'roadmap',
  interfaceName: 'RoadmapBlock',
  labels: { singular: 'Roadmap section', plural: 'Roadmap sections' },
  fields: [
    hideSectionField,
    ...sectionHeaderFields({ description: true }),
    {
      name: 'statuses',
      type: 'select',
      hasMany: true,
      options: [...roadmapStatuses],
      admin: { description: 'Which statuses to show. Empty: all of them.' },
    },
    {
      name: 'app',
      type: 'select',
      options: [{ label: 'All apps', value: 'all' }, ...roadmapApps],
      defaultValue: 'all',
    },
    {
      name: 'groups',
      type: 'array',
      label: 'Group headings',
      labels: { singular: 'Group', plural: 'Groups' },
      admin: {
        description:
          'Optional. Rename a status heading or add a line under it, e.g. "The free tool you\'re using today." under Shipped.',
        initCollapsed: true,
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'status',
              type: 'select',
              required: true,
              options: [...roadmapStatuses],
              admin: { width: '30%' },
            },
            { name: 'label', type: 'text', admin: { width: '23%', description: 'Replaces the status name.' } },
            { name: 'badge', type: 'text', admin: { width: '17%', description: 'The coloured tag.' } },
            { name: 'note', type: 'text', admin: { width: '30%' } },
          ],
        },
      ],
    },
    anchorField,
  ],
}
