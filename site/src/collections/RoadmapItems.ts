import type { CollectionConfig } from 'payload'

import { adminOnly } from '@/core/access'
import { lexicalWithout } from '@/core/editor'

export const roadmapStatuses = [
  { label: 'Shipped', value: 'shipped' },
  { label: 'In progress', value: 'in-progress' },
  { label: 'Next', value: 'next' },
  { label: 'Later', value: 'later' },
] as const

export type RoadmapStatus = (typeof roadmapStatuses)[number]['value']

// "Scalir" is the site as a whole; the apps match the registry (src/apps/registry.ts), kept as plain
// values here so this file loads without any React component
export const roadmapApps = [
  { label: 'Scalir (the whole site)', value: 'scalir' },
  { label: 'Image optimiser', value: 'image-optimiser' },
  { label: 'PDF compressor', value: 'pdf-compressor' },
] as const

export type RoadmapApp = (typeof roadmapApps)[number]['value']

// What the roadmap shows: one entry per thing shipped or planned, filtered by status and app in the
// Roadmap section (src/blocks/Roadmap). Drag to reorder: the order within a status is the order here.
export const RoadmapItems: CollectionConfig = {
  slug: 'roadmap-items',
  labels: { singular: 'Roadmap item', plural: 'Roadmap items' },
  orderable: true,
  access: {
    create: adminOnly,
    delete: adminOnly,
    read: () => true,
    update: adminOnly,
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'status', 'app', 'shippedIn'],
    description:
      'Each entry is shown in a Roadmap section, grouped by status. Drag to put them in order.',
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    {
      name: 'description',
      type: 'richText',
      editor: lexicalWithout('upload'),
    },
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          required: true,
          defaultValue: 'next',
          options: [...roadmapStatuses],
          index: true,
          admin: { width: '34%' },
        },
        {
          name: 'app',
          type: 'select',
          required: true,
          defaultValue: 'scalir',
          options: [...roadmapApps],
          index: true,
          admin: { width: '33%' },
        },
        {
          name: 'shippedIn',
          type: 'text',
          label: 'Version or date shipped',
          admin: { width: '33%', description: 'Optional, e.g. "Shipped in 1.3.6" or "v1.1".' },
        },
      ],
    },
  ],
}
