import type { CollectionSlug, Field } from 'payload'

import { pattern } from '../settings/fields'

/**
 * Site settings → Features → TikTok videos (with the tiktok module): the account the TikTok sections
 * show above the videos, with its Follow button. TikTok's own count and profile photo aren't read
 * until the Display API is connected (boilerplates PLAN.md → Later), so they're entered here.
 */
export const tiktokSettingsFields: Field[] = [
  {
    type: 'row',
    fields: [
      {
        name: 'account',
        type: 'text',
        admin: {
          description:
            'The TikTok username, without the @. Shown above the videos with a Follow button, and on any video whose link doesn’t name its account.',
          width: '50%',
        },
        hooks: {
          // Saved as checked: no spaces around it, no @ in front
          beforeValidate: [
            ({ value }) => (typeof value === 'string' ? value.trim().replace(/^@/, '') : value),
          ],
        },
        label: 'TikTok username',
        validate: pattern(/^[\w.]{2,30}$/, 'Letters, numbers, full stops and underscores only'),
      },
      {
        name: 'followers',
        type: 'text',
        admin: {
          description: 'Optional, e.g. “12K followers”. Not updated by itself, so keep it current.',
          width: '50%',
        },
        label: 'Followers line',
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'profilePhoto',
        type: 'upload',
        admin: { description: 'Optional: the account’s profile photo.', width: '50%' },
        filterOptions: { mimeType: { contains: 'image/' } },
        label: 'Profile photo',
        relationTo: 'media' as CollectionSlug,
      },
      {
        name: 'followLabel',
        type: 'text',
        admin: { description: 'The button to the account on TikTok.', width: '50%' },
        defaultValue: 'Follow',
        label: 'Follow button',
        required: true,
      },
    ],
  },
]
