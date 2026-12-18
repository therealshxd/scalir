import { APIError, type Block, type CollectionConfig } from 'payload'

import { fullAdminOnly, isFullAdmin } from '../access'
import { NEWSLETTER_SYSTEM } from './constants'
import { refreshStats, sendNewsletter, sendTest } from './endpoints'
import { coreNewsletterSections } from './sections'

/** A copy starts as a new draft: none of the sending or numbers come with it. */
const freshOnCopy = { beforeDuplicate: [() => null] }

const stat = (name: string, label: string) => ({
  name,
  type: 'number' as const,
  admin: { readOnly: true, width: '50%' },
  hooks: freshOnCopy,
  label,
})

/**
 * Newsletters (the newsletters module): built from sections in the email design (the core's, then
 * `sections`, the site's own from src/core.newsletters.ts), previewed beside the editor, saved
 * with drafts and versions like pages, and sent to the mailing list as a Resend broadcast. Once
 * sent it's kept as it went out, with Resend's numbers.
 */
export const newslettersCollection = ({
  sections = [],
}: { sections?: Block[] } = {}): CollectionConfig => ({
  slug: 'newsletters',
  access: {
    create: fullAdminOnly,
    delete: fullAdminOnly,
    read: fullAdminOnly,
    // Admins edit newsletters until they're sent or scheduled; after that the admin shows them
    // read-only, and only sending and its numbers change them (with overrideAccess)
    update: ({ req }) => (isFullAdmin(req.user) ? { sendStatus: { equals: 'draft' } } : false),
  },
  admin: {
    defaultColumns: ['title', 'subject', 'sendStatus', 'sentAt', 'updatedAt'],
    description:
      'Emails to everyone on the mailing list, in the email design (Email → Design). Build one from sections, check it beside the editor and with a test, then send it from the panel on the right. Sent newsletters stay here with their numbers.',
    group: 'Newsletters',
    livePreview: {
      url: ({ data }) =>
        data?.id ? `/next/newsletter-preview/${data.id}` : '/next/newsletter-preview',
    },
    useAsTitle: 'title',
  },
  endpoints: [sendTest, sendNewsletter, refreshStats],
  fields: [
    {
      name: 'title',
      type: 'text',
      admin: { description: 'For the admin and Resend only, e.g. "November: new dates".' },
      label: 'Name',
      required: true,
    },
    {
      type: 'row',
      fields: [
        { name: 'subject', type: 'text', admin: { width: '50%' }, required: true },
        {
          name: 'preheader',
          type: 'text',
          admin: {
            description: 'The line inboxes show after the subject.',
            width: '50%',
          },
          label: 'Preview line',
        },
      ],
    },
    {
      name: 'sections',
      type: 'blocks',
      admin: {
        description: 'In the order they show. Untick "Include" to leave one out of the email.',
      },
      blocks: [...coreNewsletterSections, ...sections],
      labels: { plural: 'Sections', singular: 'Section' },
    },
    {
      name: 'sendPanel',
      type: 'ui',
      admin: {
        components: { Field: '@/core/newsletters/admin/SendPanel#SendPanel' },
        position: 'sidebar',
      },
    },
    {
      name: 'sendStatus',
      type: 'select',
      admin: { position: 'sidebar', readOnly: true },
      defaultValue: 'draft',
      hooks: { beforeDuplicate: [() => 'draft'] },
      label: 'Sending',
      options: [
        { label: 'Not sent', value: 'draft' },
        { label: 'Sending', value: 'sending' },
        { label: 'Scheduled', value: 'scheduled' },
        { label: 'Sent', value: 'sent' },
      ],
    },
    {
      name: 'scheduledFor',
      type: 'date',
      admin: {
        condition: (data) => Boolean(data?.scheduledFor),
        date: { pickerAppearance: 'dayAndTime' },
        position: 'sidebar',
        readOnly: true,
      },
      hooks: freshOnCopy,
    },
    {
      name: 'sentAt',
      type: 'date',
      admin: {
        condition: (data) => Boolean(data?.sentAt),
        date: { pickerAppearance: 'dayAndTime' },
        position: 'sidebar',
        readOnly: true,
      },
      hooks: freshOnCopy,
      label: 'Sent',
    },
    {
      name: 'broadcastId',
      type: 'text',
      admin: { hidden: true },
      hooks: freshOnCopy,
    },
    {
      name: 'stats',
      type: 'group',
      admin: {
        condition: (data) => Boolean(data?.broadcastId),
        description:
          'From Resend, as of the time below (the panel on the right refreshes them). Opens and clicks aren’t counted: that needs tracking, which needs people’s consent.',
      },
      // Reset field by field: Payload walks into a group after its own hook
      label: 'Numbers',
      fields: [
        {
          name: 'updatedAt',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayAndTime' }, readOnly: true },
          hooks: freshOnCopy,
          label: 'As of',
        },
        { type: 'row', fields: [stat('sent', 'Sent'), stat('delivered', 'Delivered')] },
        { type: 'row', fields: [stat('bounced', 'Bounced'), stat('complained', 'Marked as spam')] },
        {
          type: 'row',
          fields: [
            stat('unsubscribed', 'Unsubscribed'),
            stat('suppressed', 'Not sent (suppressed)'),
          ],
        },
      ],
    },
  ],
  hooks: {
    beforeChange: [
      // Kept as it went out: only sending and its numbers change a sent newsletter
      ({ context, originalDoc }) => {
        if (
          originalDoc?.sendStatus &&
          originalDoc.sendStatus !== 'draft' &&
          !context[NEWSLETTER_SYSTEM]
        ) {
          throw new APIError(
            'This newsletter has been sent (or is going out), so it can’t be changed. Duplicate it to make a new one.',
            400,
            undefined,
            true,
          )
        }
      },
    ],
  },
  versions: {
    drafts: { autosave: { interval: 800 } },
    maxPerDoc: 50,
  },
})
