import type { Field } from 'payload'

import { secretField } from '../secrets'
import { SHOW_RULES } from './rules'

/**
 * Site settings → Features → Google reviews (with the reviews module): Shad Digital's OAuth client,
 * the connection panel (sign in with Google, choose the profile, refresh, disconnect), which new
 * reviews show by themselves, how names read, and the wording around the reviews.
 */
export const reviewsSettingsFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'clientId',
        type: 'text',
        admin: {
          description:
            'From Shad Digital’s Google Cloud project, approved for the Business Profile APIs (docs/deployment.md → Google reviews). The same client serves every site.',
          width: '50%',
        },
        label: 'Client ID',
      },
      secretField({ name: 'clientSecret', label: 'Client secret', admin: { width: '50%' } }),
    ],
  },
  {
    name: 'connection',
    type: 'ui',
    admin: { components: { Field: '@/core/reviews/admin/ReviewsConnection#ReviewsConnection' } },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'showNew',
        type: 'select',
        admin: {
          description:
            'Reviews with no words never show by themselves. Ticking or unticking one under Google reviews always wins.',
          width: '50%',
        },
        defaultValue: 'fourUp',
        label: 'New reviews that show by themselves',
        options: SHOW_RULES,
        required: true,
      },
      {
        name: 'names',
        type: 'select',
        admin: { width: '50%' },
        defaultValue: 'initial',
        label: 'Reviewers’ names',
        options: [
          { label: 'First name and initial (Jane S.)', value: 'initial' },
          { label: 'As on Google', value: 'full' },
        ],
        required: true,
      },
    ],
  },
  {
    name: 'wording',
    type: 'group',
    admin: { hideGutter: true },
    fields: [
      {
        name: 'summary',
        type: 'text',
        admin: {
          description:
            'Above the reviews. {rating} and {count} become the average and the number of reviews on Google. Leave empty to hide it.',
        },
        defaultValue: '{rating} out of 5 from {count} reviews on Google',
      },
      {
        type: 'row',
        fields: [
          {
            name: 'readAll',
            type: 'text',
            admin: {
              description: 'Opens the business on Google Maps. Leave empty to hide it.',
              width: '50%',
            },
            defaultValue: 'Read all our reviews on Google',
            label: 'Link to the reviews',
          },
          {
            name: 'leaveReview',
            type: 'text',
            admin: {
              description: 'Opens Google’s page for leaving a review. Leave empty to hide it.',
              width: '50%',
            },
            defaultValue: 'Leave us a review',
            label: 'Link to leave a review',
          },
        ],
      },
      {
        type: 'row',
        fields: [
          {
            name: 'posted',
            type: 'text',
            admin: { description: 'Under each review, linking to Google.', width: '33%' },
            defaultValue: 'Posted on Google',
            label: 'Under each review',
            required: true,
          },
          {
            name: 'anonymous',
            type: 'text',
            admin: { description: 'For a reviewer Google keeps anonymous.', width: '33%' },
            defaultValue: 'A Google user',
            label: 'Anonymous reviewer',
            required: true,
          },
          {
            name: 'starsLabel',
            type: 'text',
            admin: {
              description: 'Read out by screen readers for the stars. {rating} becomes the rating.',
              width: '34%',
            },
            defaultValue: 'Rated {rating} out of 5',
            label: 'Stars',
            required: true,
          },
        ],
      },
    ],
  },
]
