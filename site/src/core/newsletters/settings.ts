import type { Tab, TextField } from 'payload'

import { secretField } from '../secrets'
import { DEFAULT_SEGMENT } from './segment'

const wording = (name: string, defaultValue: string, description?: string): TextField => ({
  name,
  type: 'text',
  admin: { description, width: '50%' },
  defaultValue,
  required: true,
})

/**
 * Email → Newsletter (the newsletters module): the Resend key that keeps the list in step and sends
 * broadcasts, the segment, the webhook that brings unsubscribes back, replies, and the wording
 * every newsletter shares.
 */
export const newsletterEmailTab: Tab = {
  label: 'Newsletter',
  description:
    'For newsletters (Site settings → Features → Newsletters) and keeping the mailing list in step with Resend. Set-up: docs/deployment.md → Newsletters.',
  fields: [
    {
      name: 'newsletter',
      type: 'group',
      label: false,
      fields: [
        secretField({
          name: 'apiKey',
          label: 'Resend API key for newsletters',
          admin: {
            description:
              'A "Full access" key from resend.com → API Keys: keeping the list in step and sending broadcasts need more than "Sending access". Leave empty to use the key under Sending, if that one has full access.',
          },
        }),
        {
          name: 'segmentName',
          type: 'text',
          admin: {
            description:
              'Everyone on the mailing list goes into this segment in Resend, made there if it isn’t yet. On staging, "-staging" is added, so tests never reach the real list.',
          },
          defaultValue: DEFAULT_SEGMENT,
          label: 'Resend segment',
          required: true,
        },
        secretField({
          name: 'webhookSecret',
          label: 'Webhook signing secret',
          admin: {
            description:
              'So people who unsubscribe in Resend are unsubscribed here too: in resend.com → Webhooks, add this site’s address followed by /next/resend-webhook for the contact.updated event, then paste its signing secret (whsec_…).',
          },
        }),
        {
          name: 'replyTo',
          type: 'email',
          admin: { description: 'Leave empty for replies to go to the sender address.' },
          label: 'Replies go to',
        },
        {
          name: 'wording',
          type: 'group',
          admin: {
            description: '{firstName} in a newsletter becomes each person’s first name.',
          },
          label: 'Wording',
          fields: [
            {
              type: 'row',
              fields: [
                wording(
                  'nameFallback',
                  'there',
                  'When someone has no first name, {firstName} becomes this.',
                ),
                wording('unsubscribe', 'Unsubscribe'),
              ],
            },
            {
              ...wording('why', 'You’re getting this because you joined our mailing list.'),
              admin: { description: 'Under every newsletter, above the unsubscribe link.' },
            },
          ],
        },
      ],
    },
  ],
}
