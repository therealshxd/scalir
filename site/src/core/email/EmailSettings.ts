import type { Field, GlobalConfig, SelectField } from 'payload'

import { site } from '@/site.config'

import { fullAdminOnly } from '../access'
import { hasModule } from '../modules'
import { newsletterEmailTab } from '../newsletters/settings'
import { secretField } from '../secrets'
import { brandColourOptions, defaultColourNames, type ColourRole } from './palette'
import { defaultFooterText, defaultTitle } from './template'

const colour = (name: ColourRole, label: string): SelectField => ({
  name,
  type: 'select',
  admin: {
    components: { afterInput: ['@/core/admin/ColourSwatch#ColourSwatch'] },
    isClearable: false,
    width: '50%',
  },
  defaultValue: defaultColourNames[name],
  label,
  options: brandColourOptions,
  required: true,
})

const align = (name: string, label: string): Field => ({
  name,
  type: 'radio',
  admin: { layout: 'horizontal', width: '50%' },
  defaultValue: 'left',
  label,
  options: [
    { label: 'Left', value: 'left' },
    { label: 'Centre', value: 'center' },
    { label: 'Right', value: 'right' },
  ],
  required: true,
})

/**
 * Every email the site sends: how it looks (Design, with Payload's Live Preview of the email
 * beside the fields, drawn by /next/email-preview) and how it goes out (Sending: Resend or SMTP,
 * the sender and who gets form notifications). Admin only: it holds keys and addresses.
 */
export const EmailSettings: GlobalConfig = {
  slug: 'email-settings',
  access: {
    read: fullAdminOnly,
    update: fullAdminOnly,
  },
  admin: {
    description:
      'Form notifications, confirmations, the welcome email and password resets all use this design and are sent this way. The preview beside the fields shows the email as you change it (the eye button hides it).',
    livePreview: { openByDefault: true, url: '/next/email-preview' },
  },
  label: 'Email',
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Design',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'logo',
                  type: 'upload',
                  admin: {
                    description: site.email.logo
                      ? 'A PNG or JPG (many inboxes block SVG). Optional: with none here, emails show the site’s own logo.'
                      : 'A PNG or JPG (many inboxes block SVG). Optional.',
                    width: '50%',
                  },
                  filterOptions: { mimeType: { in: ['image/png', 'image/jpeg', 'image/gif'] } },
                  relationTo: 'media',
                },
                {
                  name: 'logoWidth',
                  type: 'number',
                  label: 'Logo width',
                  admin: { description: 'In pixels.', width: '50%' },
                  defaultValue: 160,
                  max: 560,
                  min: 40,
                  required: true,
                },
              ],
            },
            {
              name: 'title',
              type: 'text',
              admin: {
                description:
                  'In the display type, under the logo (or on its own). Leave empty for none.',
              },
              defaultValue: defaultTitle,
            },
            {
              type: 'row',
              fields: [
                align('headerAlign', 'Logo and title'),
                align('footerAlign', 'Small print and links'),
              ],
            },
            ...(
              [
                [colour('background', 'Background'), colour('panel', 'Panel')],
                [colour('text', 'Text'), colour('muted', 'Small print')],
                [colour('heading', 'Headings and title'), colour('accent', 'Links and labels')],
                [colour('button', 'Button'), colour('buttonText', 'Button text')],
              ] as Field[][]
            ).map((fields): Field => ({ type: 'row', fields })),
            {
              name: 'footerText',
              type: 'text',
              admin: { description: '{year} becomes the current year.' },
              defaultValue: defaultFooterText,
              label: 'Small print',
              required: true,
            },
            {
              name: 'showSocials',
              type: 'checkbox',
              admin: {
                description:
                  'Links to the social profiles in Site settings → Company, under each email.',
              },
              defaultValue: true,
              label: 'Show social links',
            },
          ],
        },
        {
          label: 'Sending',
          description:
            'Until Resend or an SMTP server is set up nothing is sent, only logged: form answers and sign-ups are still saved in the admin.',
          fields: [
            {
              name: 'provider',
              type: 'radio',
              admin: {
                description:
                  'Resend is a sending service (an account and a verified domain). SMTP uses Payload’s built-in email adapter with any mailbox that allows SMTP, e.g. Google Workspace or Microsoft 365.',
                layout: 'horizontal',
              },
              defaultValue: 'resend',
              label: 'Send with',
              options: [
                { label: 'Resend', value: 'resend' },
                { label: 'SMTP (Payload’s built-in email)', value: 'smtp' },
              ],
              required: true,
            },
            secretField({
              name: 'resendApiKey',
              label: 'Resend API key',
              admin: {
                condition: (_, siblingData) => siblingData?.provider !== 'smtp',
                description:
                  'From resend.com → API Keys ("Sending access" is enough). The sender address below must be on a domain verified in Resend.',
              },
            }),
            {
              name: 'smtp',
              type: 'group',
              admin: {
                condition: (_, siblingData) => siblingData?.provider === 'smtp',
                description:
                  'From the mailbox provider’s SMTP settings. Leave the server empty to use the one set on the server, if any.',
              },
              label: 'SMTP',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'host',
                      type: 'text',
                      admin: { placeholder: 'smtp.gmail.com', width: '50%' },
                      label: 'Server',
                    },
                    {
                      name: 'port',
                      type: 'number',
                      admin: {
                        description: '587 (STARTTLS) for most providers, 465 for SSL.',
                        width: '50%',
                      },
                      defaultValue: 587,
                    },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'user',
                      type: 'text',
                      admin: { autoComplete: 'off', width: '50%' },
                      label: 'Username',
                    },
                    secretField({
                      name: 'password',
                      admin: {
                        description: 'For Google or Microsoft, an app password.',
                        width: '50%',
                      },
                      label: 'Password',
                    }),
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'fromName',
                  type: 'text',
                  admin: { width: '50%' },
                  defaultValue: site.name,
                  label: 'Sender name',
                },
                {
                  name: 'fromAddress',
                  type: 'email',
                  admin: {
                    description:
                      'On the domain verified in Resend, or the SMTP mailbox’s own address. Replies to form notifications go to the sender of the form.',
                    width: '50%',
                  },
                  label: 'Sender address',
                },
              ],
            },
            {
              name: 'notifyEmails',
              type: 'array',
              admin: {
                description:
                  'Who gets the notification when someone sends a form whose notification email has "Email to" left empty.',
                initCollapsed: false,
              },
              fields: [{ name: 'email', type: 'email', required: true }],
              label: 'Send form notifications to',
              labels: { plural: 'Addresses', singular: 'Address' },
            },
            {
              name: 'testEmail',
              type: 'ui',
              admin: { components: { Field: '@/core/admin/TestEmailButton' } },
            },
          ],
        },
        // The newsletters module: Resend for newsletters and the list
        ...(hasModule('newsletters') ? [newsletterEmailTab] : []),
      ],
    },
  ],
}
