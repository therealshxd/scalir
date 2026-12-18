import type { Field } from 'payload'

import { pattern, wording } from '../settings/fields'

// Site settings → Features → Google reviews (the reviews module): the business's Google rating and up
// to five reviews Google picks, from the Places API with the Google Maps keys (Site settings →
// Features → Google Maps), shown as cards in the site's design or as Google's own panel. Never
// stored: Google's terms don't allow keeping them. (The Business Profile version, every review in
// the site's design, is parked: core/parked/business-profile-reviews.)

const showing =
  (display: 'cards' | 'panel') => (data: Record<string, unknown> | undefined) =>
    ((data as { features?: { reviews?: { display?: string } } })?.features?.reviews?.display ?? 'cards') ===
    display
const fiveStarsOnly = (data: Record<string, unknown> | undefined) =>
  showing('cards')(data) &&
  (data as { features?: { reviews?: { show?: string } } })?.features?.reviews?.show === 'fiveStars'

export const reviewsSettingsFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'placeId',
        type: 'text',
        label: 'Google place ID',
        admin: {
          description:
            'The business on Google Maps: find it with Google’s Place ID Finder (search “place ID finder”). One long code, like ChIJgeSPv3fWAAoR-uol88lIqfI.',
          width: '50%',
        },
        validate: pattern(/^[\w-]{20,}$/, 'A place ID is one long code, like ChIJgeSPv3fWAAoR-uol88lIqfI.'),
      },
      {
        name: 'display',
        type: 'select',
        label: 'How they show',
        defaultValue: 'cards',
        options: [
          { label: 'Our review cards', value: 'cards' },
          { label: 'Google’s panel', value: 'panel' },
        ],
        required: true,
        admin: {
          description:
            'Cards: in the site’s design, through the address lookup key (allowed the Places API (New)): 1,000 looks a month free, then about $25 per 1,000. Google’s panel: drawn by Google, through the maps key (allowed the Maps JavaScript API and the Places API (New)): 10,000 a month free. The panel also stands in when the cards can’t load. Prices as of December 2026.',
          width: '50%',
        },
      },
    ],
  },
  {
    name: 'show',
    type: 'select',
    label: 'Reviews to show',
    defaultValue: 'all',
    options: [
      { label: 'All the reviews Google picks (up to five)', value: 'all' },
      { label: 'Five-star reviews only', value: 'fiveStars' },
    ],
    required: true,
    admin: {
      condition: showing('cards'),
      description:
        'Google gives up to five reviews, the ones it finds most relevant, and the overall rating and count. The rating and count stay Google’s, of every review.',
    },
  },
  {
    name: 'wording',
    type: 'group',
    admin: { hideGutter: true },
    fields: [
      {
        type: 'row',
        fields: [
          {
            ...wording('all', 'Read our reviews on Google'),
            label: 'Link to all the reviews',
            admin: { width: '50%' },
          },
          {
            ...wording('count', '{count} reviews on'),
            label: 'Before Google’s logo ({count} is the number)',
            admin: { condition: showing('cards'), width: '50%' },
          },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            ...wording('more', 'Read more'),
            label: 'Open a long review',
            admin: { condition: showing('cards'), width: '33%' },
          },
          {
            ...wording('less', 'Show less'),
            label: 'Close it',
            admin: { condition: showing('cards'), width: '33%' },
          },
          {
            ...wording('view', 'View on Google'),
            label: 'Link to a review',
            admin: { condition: showing('cards'), width: '34%' },
          },
        ],
      },
      {
        ...wording(
          'fiveStarNote',
          'Only five-star reviews are shown here, most relevant first. Google doesn’t verify reviews, but it checks for fake ones and removes them.',
          'Google’s rules ask the site to say that the reviews are filtered, and how they are ordered.',
        ),
        label: 'Note under the cards',
        admin: {
          condition: fiveStarsOnly,
          description:
            'Google’s rules ask the site to say that the reviews are filtered, and how they are ordered.',
        },
      },
      {
        ...wording(
          'note',
          'Reviews chosen by Google, most relevant first. Google doesn’t verify reviews, but it checks for fake ones and removes them.',
        ),
        label: 'Note under the cards',
        admin: {
          condition: (data) => showing('cards')(data) && !fiveStarsOnly(data),
          description: 'Google’s rules ask the site to say how the reviews are ordered.',
        },
      },
    ],
  },
]
