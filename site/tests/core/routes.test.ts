// @vitest-environment node
import type { Payload } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import { brandFormEmails, NOTIFY_PLACEHOLDER } from '@/core/email/formEmails'
import { resolveSentFrom, sentFromValue } from '@/core/forms/routes'

// The site's own routes don't matter here: one made up for the test
vi.mock('@/core.content', () => ({
  formRoutes: [
    {
      collection: 'artists',
      label: 'Artist',
      form: async () => 5,
      accepts: (doc: { bookings?: { enabled?: boolean } }) => Boolean(doc.bookings?.enabled),
      recipients: (doc: { bookings?: { email?: string } }) =>
        doc.bookings?.email ? [doc.bookings.email] : [],
    },
  ],
  publicCollections: [],
}))

const artists: Record<number, object> = {
  1: { id: 1, name: 'Artist One', bookings: { enabled: true, email: 'agent@example.com' } },
  2: { id: 2, name: 'Artist Two', bookings: { enabled: false, email: 'two@example.com' } },
  3: { id: 3, name: 'Artist Three', _status: 'draft', bookings: { enabled: true } },
  4: { id: 4, name: 'Artist Four', bookings: { enabled: true } },
}

const fakePayload = {
  findByID: async ({ collection, id }: { collection: string; id: number }) => {
    if (collection === 'forms') {
      return { id, fields: [{ blockType: 'text', name: 'name', label: 'Name' }] }
    }
    if (collection === 'artists' && artists[id]) return artists[id]
    throw new Error('Not found')
  },
  findGlobal: async ({ slug }: { slug: string }) =>
    slug === 'email-settings' ? { notifyEmails: [{ email: 'team@example.com' }] } : {},
  logger: { warn: () => {} },
} as unknown as Payload

describe('forms sent from a record’s page', () => {
  it('only trusts a published record, in a listed collection, that takes the form', async () => {
    const resolve = (value: unknown, form = 5) => resolveSentFrom(fakePayload, value, form)
    expect(sentFromValue('artists', 1)).toBe('artists:1')
    expect((await resolve('artists:1'))?.sentFrom).toEqual({
      collection: 'artists',
      doc: 1,
      label: 'Artist',
      title: 'Artist One',
    })
    for (const value of ['artists:2', 'artists:3', 'artists:99', 'pages:1', 'artists:1;x', null]) {
      expect(await resolve(value)).toBeNull()
    }
    // Only from the route's own form: the contact form can't send to the artist
    expect(await resolve('artists:1', 6)).toBeNull()
  })

  const send = (sentFrom?: { collection: string; doc: number }) =>
    brandFormEmails(
      [
        {
          from: 'website@example.com',
          replyTo: 'sam@example.com',
          to: NOTIFY_PLACEHOLDER,
          subject: 'Booking enquiry',
          // As the form builder draws {{*:table}}
          html: '<p><table><tr><td>name</td><td>Sam</td></tr><tr><td>formSubmissionID</td><td>9</td></tr></table></p>',
        },
        {
          from: 'website@example.com',
          replyTo: '',
          to: 'visitor@example.com',
          subject: 'Thanks',
          html: '<p>Thanks</p>',
        },
      ],
      {
        doc: { id: 9, form: 5, submissionData: [{ field: 'name', value: 'Sam' }], sentFrom },
        req: { payload: fakePayload },
      } as never,
    ) as Promise<{ to: string; html: string }[]>

  it('sends the notification to the record’s own address, naming it', async () => {
    const [notification, confirmation] = await send({ collection: 'artists', doc: 1 })
    expect(notification?.to).toBe('agent@example.com')
    expect(notification?.html).toContain('Artist One')
    // No link into the admin for someone outside the business
    expect(notification?.html).not.toContain('/admin/collections/form-submissions')
    expect(confirmation?.to).toBe('visitor@example.com')
  })

  it('sends to the address typed, not the form builder’s HTML-escaped copy', async () => {
    const [notification, confirmation] = (await brandFormEmails(
      [
        {
          from: 'website@example.com',
          replyTo: 'o&#39;brien@example.com',
          to: NOTIFY_PLACEHOLDER,
          subject: 'New',
          html: '',
        },
        {
          from: 'website@example.com',
          replyTo: 'team@example.com',
          to: 'o&#39;brien@example.com',
          cc: 'a&amp;b@example.com',
          subject: 'Thanks',
          html: '',
        },
      ],
      {
        doc: { id: 9, form: 5, submissionData: [] },
        req: { payload: fakePayload },
      } as never,
    )) as { to: string; replyTo: string; cc?: string }[]
    expect(notification?.replyTo).toBe("o'brien@example.com")
    expect(notification?.to).toBe('team@example.com')
    expect(confirmation?.to).toBe("o'brien@example.com")
    expect(confirmation?.cc).toBe('a&b@example.com')
  })

  it('keeps a name in an address template escaped, so a visitor can’t write address syntax', async () => {
    const [email] = (await brandFormEmails(
      [
        {
          from: '"The Site" <website@example.com>',
          replyTo: '',
          to: 'Jo&quot; &lt;1x@evil.co.uk&gt;, &quot;y <o&#39;brien@example.com>',
          subject: 'New',
          html: '',
        },
      ],
      {
        doc: { id: 9, form: 5, submissionData: [] },
        req: { payload: fakePayload },
      } as never,
    )) as { from: string; to: string }[]
    expect(email?.to).toContain('&lt;1x@evil.co.uk&gt;')
    expect(email?.to).not.toContain('<1x@evil.co.uk>')
    expect(email?.from).toBe('"The Site" <website@example.com>')
  })

  it('keeps an answer holding $ patterns as typed', async () => {
    const answers = [{ field: 'name', value: 'Costs $& or $$ or $` more' }]
    const [email] = (await brandFormEmails(
      [
        {
          from: 'website@example.com',
          replyTo: '',
          to: NOTIFY_PLACEHOLDER,
          subject: 'New',
          html: '<p><table><tr><td>name</td><td>Costs $&amp; or $$ or $` more</td></tr><tr><td>formSubmissionID</td><td>9</td></tr></table></p>',
        },
      ],
      { doc: { id: 9, form: 5, submissionData: answers }, req: { payload: fakePayload } } as never,
    )) as { html: string }[]
    expect(email?.html).toContain('Costs $&amp; or $$ or $` more')
    expect(email?.html).not.toContain('<td>formSubmissionID</td>')
  })

  it('falls back to the usual addresses when the record has none or no longer takes it', async () => {
    expect((await send({ collection: 'artists', doc: 4 }))[0]?.to).toBe('team@example.com')
    expect((await send({ collection: 'artists', doc: 2 }))[0]?.to).toBe('team@example.com')
    expect((await send())[0]?.to).toBe('team@example.com')
    expect((await send())[0]?.html).toContain('/admin/collections/form-submissions/9')
  })
})
