import type { CollectionBeforeChangeHook, CollectionConfig, Field, GlobalConfig } from 'payload'

import { adminOnly, nobody } from '../access'
import { CONNECTION, REVIEWS, REVIEWS_SYNC } from './constants'

// The reviews module's records: Google reviews (a copy of each review on the business profile,
// refreshed at every sync and deleted when it's gone from Google) and the connection (the
// signed-in Google account, its refresh token encrypted, the chosen profile and the last sync).

/** Google's words: shown as they are, never edited here */
const fromGoogle = (field: Field): Field =>
  ({
    ...field,
    access: { create: () => false, update: () => false },
    admin: { ...field.admin, readOnly: true },
  }) as Field

/** An admin ticking or unticking a review: from then on the rule leaves it alone */
const markAdminChoice: CollectionBeforeChangeHook = ({ context, data, operation, originalDoc }) => {
  if (operation !== 'update' || context?.[REVIEWS_SYNC] || !originalDoc) return data
  if (typeof data?.show === 'boolean' && data.show !== !!originalDoc.show) {
    return { ...data, shownBy: 'admin' }
  }
  return data
}

/**
 * Google reviews: made, refreshed and deleted only by the sync (./sync.ts), so a review can't be
 * added or reworded here. Admins choose which show; the rest is Google's.
 */
export const googleReviewsCollection = (): CollectionConfig => ({
  slug: REVIEWS,
  access: {
    create: nobody,
    // Gone at the next refresh when it's gone from Google; disconnecting removes them all
    delete: nobody,
    read: adminOnly,
    update: adminOnly,
  },
  admin: {
    defaultColumns: ['reviewer', 'rating', 'show', 'reviewedAt'],
    description:
      'The business’s reviews on Google, refreshed every 6 hours (Site settings → Features → Google reviews). Tick the ones to show on the site. Their words come from Google and can’t be changed here; a review deleted on Google goes from here too.',
    listSearchableFields: ['reviewer', 'comment'],
    useAsTitle: 'reviewer',
  },
  defaultSort: '-reviewedAt',
  hooks: { beforeChange: [markAdminChoice] },
  labels: { plural: 'Google reviews', singular: 'Google review' },
  fields: [
    {
      name: 'show',
      type: 'checkbox',
      admin: {
        description:
          'Shown in the site’s reviews sections. New reviews follow Site settings → Features → Google reviews until you tick or untick them here.',
        position: 'sidebar',
      },
      defaultValue: false,
      index: true,
      label: 'Show on the site',
    },
    fromGoogle({
      name: 'reviewer',
      type: 'text',
      admin: { description: 'Empty when the reviewer is anonymous on Google.' },
      label: 'Name on Google',
    }),
    fromGoogle({ name: 'rating', type: 'number', label: 'Stars', max: 5, min: 0 }),
    fromGoogle({ name: 'comment', type: 'textarea', label: 'Review' }),
    {
      type: 'row',
      fields: [
        fromGoogle({
          name: 'reviewedAt',
          type: 'date',
          admin: { date: { displayFormat: 'd MMM yyyy' }, width: '33%' },
          index: true,
          label: 'Reviewed',
        }),
        fromGoogle({
          name: 'editedAt',
          type: 'date',
          admin: { date: { displayFormat: 'd MMM yyyy' }, width: '33%' },
          label: 'Last edited on Google',
        }),
        fromGoogle({
          name: 'seenAt',
          type: 'date',
          admin: { date: { displayFormat: 'd MMM yyyy, HH:mm' }, width: '34%' },
          index: true,
          label: 'Last refreshed',
        }),
      ],
    },
    fromGoogle({ name: 'anonymous', type: 'checkbox', admin: { hidden: true } }),
    fromGoogle({
      name: 'reviewId',
      type: 'text',
      admin: { hidden: true },
      index: true,
      required: true,
      unique: true,
    }),
    fromGoogle({ name: 'location', type: 'text', admin: { hidden: true }, index: true }),
    {
      name: 'shownBy',
      type: 'select',
      access: { create: () => false, update: () => false },
      admin: { hidden: true },
      defaultValue: 'rule',
      options: [
        { label: 'The rule in Site settings', value: 'rule' },
        { label: 'An admin', value: 'admin' },
      ],
    },
  ],
  timestamps: true,
})

/**
 * The connection to Google: written only by the connect, sync and disconnect routes (never from a
 * form, so a settings page left open can't save over a newer sync), read by admins and the server.
 * The refresh token is encrypted (encryptSecret) and never leaves the server.
 */
export const googleReviewsConnection: GlobalConfig = {
  slug: CONNECTION,
  access: { read: adminOnly, update: nobody },
  admin: { hidden: true },
  label: 'Google reviews connection',
  fields: [
    { name: 'account', type: 'text' },
    { name: 'refreshToken', type: 'text', access: { read: () => false } },
    { name: 'locations', type: 'json' },
    { name: 'location', type: 'text' },
    { name: 'locationTitle', type: 'text' },
    { name: 'mapsUri', type: 'text' },
    { name: 'newReviewUri', type: 'text' },
    { name: 'averageRating', type: 'number' },
    { name: 'totalReviewCount', type: 'number' },
    { name: 'syncedAt', type: 'date' },
    { name: 'checkedAt', type: 'date' },
    { name: 'error', type: 'text' },
  ],
}
