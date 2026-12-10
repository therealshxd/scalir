import type { Tab } from 'payload'

import { site } from '@/site.config'

/**
 * Site settings → Careers (the careers module): who gets new applications, how long they're kept,
 * the email to the applicant, and the wording of the application form and job pages.
 */
export const careersTab = (): Tab => ({
  label: 'Careers',
  fields: [
    {
      name: 'careers',
      type: 'group',
      label: false,
      fields: [
        {
          name: 'notifyEmails',
          type: 'array',
          label: 'Send new applications to',
          admin: {
            description:
              'Each new application is emailed here with a link to it in the admin. Empty: the addresses under Email → Sending.',
          },
          fields: [{ name: 'email', type: 'email', required: true }],
        },
        {
          name: 'retentionMonths',
          type: 'number',
          label: 'Keep applications for (months)',
          required: true,
          defaultValue: 6,
          min: 1,
          max: 36,
          admin: {
            description:
              'Applications and their CVs are deleted automatically once they are this old (checked every night).',
          },
        },
        {
          name: 'confirmation',
          type: 'group',
          label: 'Email to the applicant',
          admin: {
            description:
              'Sent straight after they apply. {name} becomes their first name, and {role} becomes “the Static guarding officer role” (or “a role with us” for a general application).',
          },
          fields: [
            {
              name: 'subject',
              type: 'text',
              required: true,
              defaultValue: 'We’ve received your application',
            },
            {
              name: 'message',
              type: 'textarea',
              required: true,
              admin: { rows: 6 },
              defaultValue: `Hi {name},\n\nThank you for applying to ${site.name} for {role}. We review every application and will be in touch about the next steps.\n\n${site.name}`,
            },
          ],
        },
        {
          name: 'form',
          type: 'group',
          label: 'Application form',
          admin: { description: 'Used on the Careers page and every job page.' },
          fields: [
            {
              name: 'messagePlaceholder',
              type: 'text',
              defaultValue: 'Your experience and when you could start.',
            },
            {
              name: 'privacyNote',
              type: 'textarea',
              admin: { rows: 2 },
              defaultValue:
                'We’ll use your details to assess your application and get back to you.',
            },
            {
              name: 'rightToWorkLabel',
              type: 'text',
              defaultValue: 'I have the right to work in the UK.',
            },
            {
              name: 'consentLabel',
              type: 'text',
              defaultValue: `I agree to ${site.name} keeping my details and CV to consider my application.`,
            },
            { name: 'submitLabel', type: 'text', defaultValue: 'Send application' },
            {
              name: 'successHeading',
              type: 'text',
              defaultValue: 'Thank you for applying.',
            },
            {
              name: 'successText',
              type: 'textarea',
              admin: { rows: 2 },
              defaultValue: `Your application has been received by ${site.name}. We’ve emailed you a confirmation.`,
            },
          ],
        },
        {
          name: 'jobPage',
          type: 'group',
          label: 'Job pages',
          fields: [
            { name: 'backLabel', type: 'text', defaultValue: 'All open roles' },
            {
              type: 'row',
              fields: [
                {
                  name: 'applyButton',
                  type: 'text',
                  defaultValue: 'Apply now',
                  admin: { width: '50%' },
                },
                {
                  name: 'openRolesButton',
                  type: 'text',
                  defaultValue: 'See open roles',
                  admin: { width: '50%' },
                },
              ],
            },
            {
              name: 'factLabels',
              type: 'group',
              label: 'Key facts labels',
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'location',
                      type: 'text',
                      defaultValue: 'Location',
                      admin: { width: '20%' },
                    },
                    {
                      name: 'type',
                      type: 'text',
                      defaultValue: 'Hours',
                      admin: { width: '20%' },
                    },
                    {
                      name: 'pay',
                      type: 'text',
                      defaultValue: 'Pay',
                      admin: { width: '20%' },
                    },
                    {
                      name: 'licence',
                      type: 'text',
                      defaultValue: 'Licence',
                      admin: { width: '20%' },
                    },
                    {
                      name: 'closing',
                      type: 'text',
                      defaultValue: 'Closing date',
                      admin: { width: '20%' },
                    },
                  ],
                },
              ],
            },
            { name: 'detailsHeading', type: 'text', defaultValue: 'About the role' },
            {
              name: 'requirementsHeading',
              type: 'text',
              defaultValue: 'What you’ll need',
            },
            { name: 'applyEyebrow', type: 'text', defaultValue: 'Apply' },
            {
              name: 'applyHeading',
              type: 'textarea',
              admin: { rows: 2 },
              defaultValue: 'Apply for\nthis role.',
            },
            {
              name: 'applyIntro',
              type: 'textarea',
              admin: { rows: 3 },
              defaultValue:
                'Tell us who you are and what you can do. A CV helps, but a short note about your experience and availability is enough to start.',
            },
            {
              name: 'closedHeading',
              type: 'text',
              defaultValue: 'This role is no longer available.',
            },
            {
              name: 'closedText',
              type: 'textarea',
              admin: { rows: 2 },
              defaultValue:
                'Applications for this role have closed. Have a look at our open roles, or send us a general application.',
            },
          ],
        },
      ],
    },
  ],
})
