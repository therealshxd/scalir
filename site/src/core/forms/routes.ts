import type { Field, Payload, PayloadRequest } from 'payload'

import { formRoutes } from '@/core.content'

import type { AnyDoc } from '../seo/content'

import { SENT_FROM_FIELD, sentFromValue } from './sentFrom'

export { SENT_FROM_FIELD, sentFromValue }

/**
 * A form sent from one record's page goes to that record's own address instead of the site's
 * notification addresses: a booking enquiry on an artist's page to the artist, say. Each site
 * lists its routes in src/core.content.ts (`formRoutes`, empty when it has none).
 */
export type FormRoute = {
  /** The collection whose pages carry the form, e.g. 'artists' */
  collection: string
  /** What the record is, for the email and the admin, e.g. "Artist" */
  label: string
  /** The form these pages carry (e.g. the booking form in Site settings); others are ignored */
  form: (payload: Payload) => Promise<number | null | undefined>
  /** Whether this record takes the form at all (e.g. the artist takes bookings) */
  accepts: (doc: AnyDoc) => boolean
  /** Where the notification goes. None: the site's usual addresses */
  recipients: (doc: AnyDoc) => string[]
}

export type SentFrom = { collection: string; doc: number; label: string; title: string }

/**
 * The record a form says it was sent from, if the form is the one its route names and the record
 * is a published one in a listed collection that takes the form. The value comes from the browser,
 * so nothing in it is trusted.
 */
export async function resolveSentFrom(
  payload: Payload,
  value: unknown,
  formId: number,
  req?: PayloadRequest,
): Promise<{ route: FormRoute; doc: AnyDoc; sentFrom: SentFrom } | null> {
  const match = /^([a-z][a-z0-9-]*):(\d+)$/.exec(String(value ?? ''))
  if (!match) return null
  const [, collection, rawId] = match
  const route = formRoutes.find((r) => r.collection === collection)
  if (!route) return null
  try {
    if ((await route.form(payload)) !== formId) return null
    const doc = (await payload.findByID({
      collection: collection as never,
      depth: 0,
      draft: false,
      id: Number(rawId),
      overrideAccess: true,
      req,
    })) as AnyDoc
    if (doc._status === 'draft' || !route.accepts(doc)) return null
    return {
      doc,
      route,
      sentFrom: {
        collection,
        doc: doc.id as number,
        label: route.label,
        title: String(doc.title ?? doc.name ?? doc.id),
      },
    }
  } catch {
    return null
  }
}

/** On Form submissions: which record's page it was sent from, if any (read only). */
export const sentFromField: Field = {
  name: SENT_FROM_FIELD,
  type: 'group',
  admin: {
    condition: (data) => Boolean(data?.[SENT_FROM_FIELD]?.collection),
    description: 'Sent from this page, so the notification went to its own address.',
    position: 'sidebar',
    readOnly: true,
  },
  fields: [
    { name: 'label', type: 'text', label: 'Kind' },
    { name: 'title', type: 'text', label: 'Name' },
    { name: 'collection', type: 'text', admin: { hidden: true } },
    { name: 'doc', type: 'number', admin: { hidden: true } },
  ],
  label: 'Sent from',
}
