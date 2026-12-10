import type { Tab } from 'payload'

import { wording } from '../settings/fields'

/** Site settings → Galleries: the fixed wording on gallery pages, cards and filters. */
export const galleriesTab = (): Tab => ({
  label: 'Galleries',
  fields: [
    {
      name: 'galleryWording',
      type: 'group',
      admin: { hideGutter: true },
      label: false,
      fields: [
        wording('photoCount', '{count} photos', '{count} becomes the number.'),
        wording('all', 'All', 'The filter that shows every gallery.'),
        wording('allYears', 'All years'),
        wording('viewGallery', 'View gallery'),
        wording(
          'seeAll',
          'See all {count} photos',
          'The button from a Gallery section to the gallery’s page. {count} becomes the number.',
        ),
        wording('backLink', 'All galleries'),
        wording('empty', 'No galleries here yet. Try another filter.'),
      ],
    },
  ],
})
