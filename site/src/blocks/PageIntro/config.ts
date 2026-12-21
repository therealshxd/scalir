import type { Block } from 'payload'

import { link } from '@/fields/link'

import { actionLinksField } from '../fields'

export const pageIntroBlock: Block = {
  slug: 'pageIntro',
  interfaceName: 'PageIntroBlock',
  labels: { singular: 'Page intro', plural: 'Page intros' },
  fields: [
    // Never hidden (the page needs its h1), but every section has the field so code that reads
    // `hideSection` off a layout works on all of them
    {
      name: 'hideSection',
      type: 'checkbox',
      defaultValue: false,
      admin: { hidden: true },
    },
    {
      name: 'heading',
      type: 'text',
      required: true,
      label: 'Main heading (the page h1)',
    },
    { name: 'lead', type: 'richText', label: 'Lead text' },
    actionLinksField(link({ appearances: false })),
    {
      type: 'row',
      fields: [
        {
          name: 'showBreadcrumb',
          type: 'checkbox',
          label: 'Show breadcrumb',
          defaultValue: true,
          admin: {
            width: '50%',
            description: 'Home › the page breadcrumb label. Never shown on the home page.',
          },
        },
        {
          name: 'headingSize',
          type: 'select',
          defaultValue: 'standard',
          options: [
            { label: 'Standard', value: 'standard' },
            { label: 'Large (Home and landing pages)', value: 'large' },
          ],
          admin: { width: '50%' },
        },
      ],
    },
  ],
}
