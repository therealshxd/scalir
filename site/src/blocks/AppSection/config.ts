import type { Block } from 'payload'

import { liveApps, registry } from '@/apps/registry'
import { hideSectionField } from '@/fields/section'

// The App section: one of the site's apps (today the image tool) mounted in the page. Every
// starting setting is optional: left empty, the tool uses its own default (Payload stores null).
// Rendered by Component.tsx (the shell, on the server) and AppMount.client.tsx (loads the bundle).
export const appSectionBlock: Block = {
  slug: 'appSection',
  interfaceName: 'AppSectionBlock',
  labels: { singular: 'App section', plural: 'App sections' },
  fields: [
    hideSectionField,
    {
      name: 'app',
      type: 'select',
      required: true,
      defaultValue: 'image-optimiser',
      options: liveApps.map((id) => ({ label: registry[id].name, value: id })),
      admin: { description: 'Only apps that are live can be added to a page.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'goal',
          type: 'select',
          label: 'Starting goal',
          options: [
            { label: 'Website', value: 'web' },
            { label: 'Email', value: 'email' },
            { label: 'Social', value: 'social' },
            { label: 'Smallest', value: 'tiny' },
            { label: 'Best quality', value: 'best' },
          ],
          admin: { width: '50%', description: 'Empty: Website.' },
        },
        {
          name: 'format',
          type: 'select',
          label: 'Starting format',
          options: [
            { label: 'Auto', value: 'auto' },
            { label: 'JPG', value: 'jpeg' },
            { label: 'PNG', value: 'png' },
            { label: 'WebP', value: 'webp' },
            { label: 'AVIF', value: 'avif' },
          ],
          admin: { width: '50%', description: "Empty: the goal's own format." },
        },
      ],
    },
    {
      name: 'fullSize',
      type: 'checkbox',
      label: 'Full size (no resizing)',
      defaultValue: false,
      admin: { description: 'For the convert pages. Overrides "Fit within".' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'fitWithin',
          type: 'number',
          label: 'Fit within (px)',
          min: 1,
          max: 99999,
          admin: {
            width: '34%',
            step: 1,
            description: 'Longest side. Empty: the goal decides.',
            condition: (_, siblingData) => !siblingData?.fullSize,
          },
        },
        {
          name: 'maxMB',
          type: 'number',
          label: 'Largest file (MB)',
          min: 0.1,
          max: 1000,
          admin: { width: '33%', step: 0.1, description: 'Empty: the goal decides.' },
        },
        {
          name: 'qualityFloor',
          type: 'number',
          label: 'Lowest quality (1 to 100)',
          min: 1,
          max: 100,
          admin: { width: '33%', step: 1, description: 'Empty: the goal decides.' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'showFullApp',
          type: 'checkbox',
          label: 'Show "Open full app"',
          defaultValue: true,
          admin: { width: '50%' },
        },
        {
          name: 'rememberSettings',
          type: 'checkbox',
          label: 'Remember settings',
          defaultValue: false,
          admin: {
            width: '50%',
            description: "Saves the visitor's settings and presets in their browser. On for the home page, off for landing pages.",
          },
        },
      ],
    },
    {
      name: 'anchor',
      type: 'text',
      label: 'Anchor ID',
      defaultValue: 'tool',
      admin: {
        description:
          'Lets links jump here: "tool" for /#tool. A second App section on a page becomes tool-2.',
      },
    },
    {
      name: 'note',
      type: 'text',
      label: 'Note above the tool',
      admin: { description: 'Optional, e.g. "Preconfigured for HEIC → JPG at full size — tweak anything below."' },
    },
  ],
}
