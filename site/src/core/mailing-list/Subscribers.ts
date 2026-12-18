import { type CollectionConfig, type CollectionSlug, type Field, ValidationError } from 'payload'

import { site } from '@/site.config'

import { fullAdminOnly, nobody } from '../access'
import { checkPhone } from '../addresses/phone'
import { attributionField } from '../attribution/fields'
import { hasModule } from '../modules'
import { syncAllToResend } from '../newsletters/syncAll'
import { forgetInResend, syncToResend } from '../newsletters/resendSync'
import { exportCsv } from './exportCsv'
import { importCsv } from './importCsv'

const attach = site.mailingList.attach
const newsletters = hasModule('newsletters')

// Mailing list sign-ups. Admin only: the public sign-up forms write through a server action
// (./actions.ts), never through the REST or GraphQL API. Unsubscribing happens on /unsubscribe,
// from the signed link in each email (or, with the newsletters module, in Resend: its webhook).
// People can be imported from a spreadsheet (./importCsv.ts). With the newsletters module, every
// change is copied to Resend (src/core/newsletters/resendSync.ts).
export const Subscribers: CollectionConfig = {
  slug: 'subscribers',
  access: {
    create: nobody,
    delete: fullAdminOnly,
    read: fullAdminOnly,
    update: fullAdminOnly,
  },
  admin: {
    components: {
      beforeListTable: ['@/core/admin/ExportSubscribers#ExportButtons'],
    },
    defaultColumns: [
      'email',
      'firstName',
      'lastName',
      'source',
      ...(attach ? [attach.field] : []),
      'consentedAt',
      'unsubscribed',
    ],
    description: newsletters
      ? 'Everyone on the mailing list. Import people from a spreadsheet (saved as CSV), or export them; with Newsletters on (Site settings → Features), the list is kept in step with Resend.'
      : 'Everyone on the mailing list. Import people from a spreadsheet (saved as CSV), or export a CSV to import into a sending tool; it carries each person’s unsubscribe link.',
    ...(newsletters ? { group: 'Newsletters' } : {}),
    useAsTitle: 'email',
  },
  endpoints: [exportCsv, importCsv, ...(newsletters ? [syncAllToResend] : [])],
  fields: [
    {
      name: 'email',
      type: 'email',
      // Lowercase, so an import, a second sign-up and Resend's webhook all find the same person
      hooks: {
        beforeValidate: [
          ({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value),
        ],
      },
      index: true,
      required: true,
      unique: true,
    },
    {
      type: 'row',
      fields: [
        { name: 'firstName', type: 'text', admin: { width: '50%' } },
        { name: 'lastName', type: 'text', admin: { width: '50%' } },
      ],
    },
    {
      name: 'mobile',
      type: 'text',
      admin: { description: 'Saved with the country code (+44…); type it the usual way.' },
      hooks: {
        // On the server only: the phone data is too big for the admin's browser bundle
        beforeChange: [
          ({ value }) => {
            if (!value || typeof value !== 'string' || !value.trim()) return null
            const phone = checkPhone(value, site.country, site.country)
            if (!phone) {
              throw new ValidationError({
                errors: [{ message: 'That doesn’t look like a phone number.', path: 'mobile' }],
              })
            }
            return phone
          },
        ],
      },
      label: 'Mobile number',
    },
    {
      name: 'source',
      type: 'select',
      options: [...site.mailingList.sources, { label: 'Imported', value: 'import' }],
      required: true,
    },
    attributionField,
    ...(attach
      ? ([
          {
            name: attach.field,
            type: 'relationship',
            admin: { description: attach.description },
            hasMany: true,
            label: attach.label,
            relationTo: attach.collection as CollectionSlug,
          },
        ] satisfies Field[])
      : []),
    {
      name: 'consentText',
      type: 'textarea',
      admin: {
        description:
          'The consent wording the subscriber agreed to, or for an import, the file and who confirmed everyone agreed.',
        readOnly: true,
      },
    },
    {
      name: 'consentedAt',
      type: 'date',
      admin: { date: { pickerAppearance: 'dayAndTime' }, readOnly: true },
    },
    { name: 'unsubscribed', type: 'checkbox', defaultValue: false },
    {
      name: 'unsubscribedAt',
      type: 'date',
      admin: {
        condition: (data) => !!data?.unsubscribed,
        date: { pickerAppearance: 'dayAndTime' },
        readOnly: true,
      },
    },
    ...(newsletters
      ? ([
          {
            name: 'resend',
            type: 'group',
            admin: {
              condition: (data) => Boolean(data?.resend?.syncedAt || data?.resend?.error),
              description: 'Copied to Resend with Newsletters on (Site settings → Features).',
            },
            fields: [
              {
                name: 'syncedAt',
                type: 'date',
                admin: { date: { pickerAppearance: 'dayAndTime' }, readOnly: true },
                label: 'Last copied',
              },
              { name: 'error', type: 'text', admin: { readOnly: true }, label: 'Last problem' },
            ],
            label: 'Resend',
          },
        ] satisfies Field[])
      : []),
  ],
  hooks: {
    ...(newsletters ? { afterChange: [syncToResend], afterDelete: [forgetInResend] } : {}),
    beforeChange: [
      // Ticking "Unsubscribed" in the admin records when, as the unsubscribe page does
      ({ data, originalDoc }) => {
        if (data.unsubscribed && !originalDoc?.unsubscribed) {
          data.unsubscribedAt ??= new Date().toISOString()
        }
        if (data.unsubscribed === false) data.unsubscribedAt = null
        return data
      },
    ],
  },
}
