import type { Field } from 'payload'

import { secretField } from '../secrets'
import { wording } from '../settings/fields'

/**
 * Site settings → Features → Google Maps (with the maps module): a browser key for maps (Maps
 * Embed API, public: it's in the page), a server key for address suggestions (Places API (New),
 * encrypted, used only by the site's server) and the maps' wording.
 */
export const mapsSettingsFields: Field[] = [
  {
    name: 'browserKey',
    type: 'text',
    admin: {
      description:
        'For maps: in Google Cloud, allowed only the Maps Embed API and this site’s addresses (with Google reviews shown as Google’s panel, the Maps JavaScript API and the Places API (New) too). It appears in the page source.',
    },
    label: 'Maps key',
  },
  secretField({
    name: 'serverKey',
    label: 'Address lookup key',
    admin: {
      description:
        'For address suggestions as people type, and Google reviews as cards, used only by this site’s server: in Google Cloud, allowed only the Places API (New). Leave empty for maps without either.',
    },
  }),
  {
    name: 'wording',
    type: 'group',
    admin: { hideGutter: true },
    fields: [
      {
        type: 'row',
        fields: [
          { ...wording('openInMaps', 'Open in Google Maps'), admin: { width: '50%' } },
          {
            ...wording('mapTitle', 'Map of {place}'),
            admin: {
              description: 'Read out by screen readers for the map. {place} becomes the place.',
              width: '50%',
            },
          },
        ],
      },
    ],
  },
]
