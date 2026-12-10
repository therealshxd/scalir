import type { Block, Field } from 'payload'

import { videoSourceFields } from './fields'

/**
 * The Video section: a heading, text and one video (YouTube or an upload) side by side, with an
 * optional button. Each site passes its own link field for the button and draws the section in its
 * design around the core's VideoPlayer (src/blocks/Video/Component.tsx). `first` puts the site's
 * own fields at the top, e.g. "Hide this section".
 */
export const videoBlock = ({
  button,
  first = [],
}: { button?: Field; first?: Field[] } = {}): Block => ({
  slug: 'video',
  interfaceName: 'VideoBlock',
  fields: [
    ...first,
    {
      type: 'row',
      fields: [
        {
          name: 'eyebrow',
          type: 'text',
          admin: { description: 'A small label above the heading.', width: '30%' },
        },
        {
          name: 'heading',
          type: 'textarea',
          admin: { description: 'Line breaks are kept.', rows: 2, width: '70%' },
          required: true,
        },
      ],
    },
    { name: 'text', type: 'textarea' },
    {
      name: 'video',
      type: 'group',
      fields: [
        ...videoSourceFields,
        {
          name: 'title',
          type: 'text',
          admin: { description: 'What the video shows, for people who can’t see it.' },
          required: true,
        },
      ],
    },
    {
      name: 'videoSide',
      type: 'radio',
      admin: { layout: 'horizontal' },
      defaultValue: 'left',
      options: [
        { label: 'Video left', value: 'left' },
        { label: 'Video right', value: 'right' },
      ],
    },
    ...(button ? [button] : []),
  ],
  labels: { singular: 'Video section', plural: 'Video sections' },
})
