import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import type { FieldConfig, FieldsConfig } from '@payloadcms/plugin-form-builder/types'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { seoPlugin } from '@payloadcms/plugin-seo'
import type { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import type { Field, Plugin } from 'payload'

import { publicCollections } from '@/core.content'
import { site } from '@/site.config'

import { adminAccessByDefault, fullAdminOnly, fullAdminOnlyField, nobody } from './access'
import { attributionField } from './attribution/fields'
import { emailEditor } from './editor'
import { revalidateRedirects } from './hooks'
import { storagePlugins } from './storage'
import { brandFormEmails, NOTIFY_PLACEHOLDER } from './email/formEmails'
import { passwordLinksPlugin } from './password-links/plugin'
import { twoFactorPlugin } from './two-factor/plugin'
import { sentFromField } from './forms/routes'
import { SELECT_MANY, selectManyBlock } from './forms/selectMany'
import { SENDER_FIELD, senderField } from './forms/sender'
import { pathIn, type AnyDoc } from './seo/content'
import { getServerSideURL } from './url'

const generateTitle: GenerateTitle<AnyDoc> = ({ doc }) => {
  const title = doc && (doc.title ?? doc.name)
  return title ? `${title} | ${site.name}` : site.name
}

const generateURL: GenerateURL<AnyDoc> = ({ doc, collectionSlug }) => {
  const url = getServerSideURL()
  const path = collectionSlug ? pathIn(publicCollections, collectionSlug, doc) : null
  return path ? `${url}${path}` : url
}

/**
 * The plugins every site has: upload storage (./storage.ts), redirects for every collection with
 * pages (src/core.content.ts),
 * the SEO plugin's preview and generate buttons, and the form builder, whose emails are drawn in
 * the email design and sent to the addresses under Email → Sending. Public forms send through a
 * server action with spam checks (src/core/forms/actions.ts), never straight to the API. Last,
 * two-factor log-in for the admin (./two-factor), and full admins only for any access rule left unset.
 */
export const corePlugins = ({
  formFields = {
    checkbox: true,
    country: false,
    date: true,
    payment: false,
    radio: true,
    state: false,
  },
  formSubmissions = {},
}: {
  formFields?: FieldsConfig
  /**
   * For a site that keeps form answers somewhere else (Jobs Surrey moves each submission's answers
   * into its own encrypted database): `sender: false` keeps the sender's name off the submission,
   * so the list shows the form and the date. The site's own fields and hooks go on with
   * `extendCollection('form-submissions', …)` (./extend.ts) after these plugins.
   */
  formSubmissions?: { sender?: boolean }
} = {}): Plugin[] => {
  const sender = formSubmissions.sender !== false
  return [
    // Uploads on disk or in an S3-compatible bucket (./storage.ts)
    ...storagePlugins(),
    redirectsPlugin({
      collections: publicCollections.map((c) => c.slug),
      overrides: {
        // @ts-expect-error - This is a valid override, mapped fields don't resolve to the same type
        fields: ({ defaultFields }) =>
          defaultFields.map((field) =>
            'name' in field && field.name === 'from'
              ? {
                  ...field,
                  admin: {
                    description: 'The old address, e.g. /old-page. Takes effect straight away.',
                  },
                }
              : field,
          ),
        hooks: { afterChange: [revalidateRedirects] },
      },
    }),
    seoPlugin({ generateTitle, generateURL }),
    formBuilderPlugin({
      // A form email with "Email to" left empty is the notification to the site: brandFormEmails
      // sends it to the addresses under Email → Sending, and draws every form email in the design
      beforeEmail: brandFormEmails,
      defaultToEmail: NOTIFY_PLACEHOLDER,
      // "Select several" is the core's own field type (./forms/selectMany.ts), on every site unless
      // it is switched off like any other
      fields: { [SELECT_MANY]: selectManyBlock as unknown as FieldConfig, ...formFields },
      formOverrides: {
        fields: ({ defaultFields }) =>
          defaultFields.map((field) => {
            if ('name' in field && field.name === 'emails' && field.type === 'array') {
              return {
                ...field,
                // Who gets each email is nobody else's business: keep it out of the public API, and
                // only full admins choose it, so nobody can send the enquiries to themselves
                access: {
                  create: fullAdminOnlyField,
                  read: fullAdminOnlyField,
                  update: fullAdminOnlyField,
                },
                admin: {
                  ...field.admin,
                  description:
                    'Usually two: a notification to you (leave "Email to" empty to send it to the addresses under Email → Sending, and put {{email}} in "Reply to") and a confirmation to the sender ("Email to" {{email}}). {{name}} puts in one answer, {{*:table}} all of them, [phone] or [email: Bookings] a contact card’s details. Keep answers out of the confirmation: it goes to whatever address was typed in.',
                },
                // The form builder writes the message into the email itself, with no images,
                // rules, alignment or indent. The confirmation message keeps the site's editor
                fields: field.fields.map((emailField) =>
                  'name' in emailField && emailField.name === 'message'
                    ? { ...emailField, editor: emailEditor }
                    : emailField,
                ),
              } satisfies Field
            }
            return field
          }),
      },
      formSubmissionOverrides: {
        // The form builder lets any admin read them unless told otherwise
        access: { create: nobody, read: fullAdminOnly },
        // Who it is from, which form and when, newest first: the answers are rows of their own,
        // which a list can't show (./forms/sender.ts)
        admin: sender
          ? {
              defaultColumns: [SENDER_FIELD, 'form', 'createdAt'],
              description:
                'What people sent through the forms on the site, newest first. Search by the sender’s name.',
              listSearchableFields: [SENDER_FIELD],
              useAsTitle: SENDER_FIELD,
            }
          : {
              defaultColumns: ['form', 'createdAt'],
              description: 'What people sent through the forms on the site, newest first.',
            },
        defaultSort: '-createdAt',
        fields: ({ defaultFields }) => [
          ...defaultFields,
          ...(sender ? [senderField] : []),
          sentFromField,
          attributionField,
        ],
      },
    }),
    twoFactorPlugin(),
    // Links to set a password for new admins (B24)
    passwordLinksPlugin(),
    adminAccessByDefault(),
  ]
}
