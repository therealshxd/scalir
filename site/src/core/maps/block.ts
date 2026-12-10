import type { Block, Field } from 'payload'

import { placeOf } from './place'

/**
 * The Map section (with the maps module): a heading and text beside a Google map, laid out like the
 * Video section. Each site draws it in its design around the core's MapEmbed
 * (src/blocks/Map/Component.tsx) and hides it while Google Maps is off. The place left empty is the
 * address in Site settings → Company. `first` puts the site's own fields at the top, e.g. "Hide
 * this section".
 */
export const mapBlock = ({ first = [] }: { first?: Field[] } = {}): Block => ({
  slug: 'map',
  interfaceName: 'MapBlock',
  fields: [
    ...first,
    {
      type: 'row',
      fields: [
        {
          name: 'eyebrow',
          type: 'text',
          admin: {
            description: 'A small label above the heading, e.g. Getting here.',
            width: '30%',
          },
        },
        {
          name: 'heading',
          type: 'textarea',
          admin: { description: 'Line breaks are kept.', rows: 2, width: '70%' },
          required: true,
        },
      ],
    },
    {
      name: 'text',
      type: 'textarea',
      admin: { description: 'Directions, parking, the nearest station.' },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'place',
          type: 'text',
          admin: {
            description:
              'What you’d type into Google Maps to find it: the name and address, e.g. "The Old Mill, 12 High Street, Guildford GU1 3AA". Leave empty for the address in Site settings → Company.',
            width: '70%',
          },
        },
        {
          name: 'zoom',
          type: 'select',
          admin: { width: '30%' },
          defaultValue: '15',
          options: [
            { label: 'Building', value: '17' },
            { label: 'Streets', value: '15' },
            { label: 'Area', value: '13' },
            { label: 'Town', value: '11' },
          ],
          required: true,
        },
      ],
    },
    {
      name: 'mapSide',
      type: 'radio',
      admin: { layout: 'horizontal' },
      defaultValue: 'right',
      options: [
        { label: 'Map left', value: 'left' },
        { label: 'Map right', value: 'right' },
      ],
    },
  ],
  labels: { singular: 'Map section', plural: 'Map sections' },
})

/** The Map section's place: its own, or else the company's name and address from Site settings. */
export const mapSectionPlace = (
  place: string | null | undefined,
  settings: { companyName?: string | null; address?: string | null },
) => (place?.trim() ? place.trim() : placeOf(settings.companyName, settings.address))

/**
 * "Show a map" on a record with an address (a venue, an event's venue, an office): a Google map of
 * it once it has an address, while Google Maps is on. On to start with.
 */
export const showMapField: Field = {
  name: 'showMap',
  type: 'checkbox',
  admin: {
    description:
      'A Google map of the address, once there is one (Site settings → Features → Google Maps).',
  },
  defaultValue: true,
  label: 'Show a map',
}
