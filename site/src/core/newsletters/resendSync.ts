import configPromise from '@payload-config'
import { type CollectionAfterChangeHook, type CollectionAfterDeleteHook, getPayload } from 'payload'

import type { Subscriber } from '@/payload-types'

import { SKIP_RESEND } from './constants'
import { deleteContact, getNewsletterConfig, saveContact } from './resend'

const watched = ['email', 'firstName', 'lastName', 'unsubscribed', 'consentedAt'] as const

type ResendFields = { resend?: { error?: string | null; syncedAt?: string | null } }

const SETTLE_MS = 1500
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Saves how the copy to Resend went on the subscriber (without copying again). */
async function note(id: number, error: string | null) {
  const payload = await getPayload({ config: configPromise })
  await payload
    .update({
      collection: 'subscribers',
      context: { [SKIP_RESEND]: true },
      // The Resend group only exists with the module
      data: {
        resend: error ? { error } : { error: null, syncedAt: new Date().toISOString() },
      } satisfies ResendFields as never,
      id,
      overrideAccess: true,
    })
    .catch((err) => payload.logger.error({ err, msg: 'Saving a Resend sync result failed' }))
}

/**
 * Copies a sign-up or change to Resend (the newsletters module, switched on). In the
 * background, so a slow or down Resend never holds up a sign-up; the result is saved on the
 * subscriber. Subscribed people never get an "unsubscribed: false" unless they've just signed up
 * again (a new consent), so an unsubscribe made in Resend is never undone from here.
 */
export const syncToResend: CollectionAfterChangeHook<Subscriber> = ({
  context,
  doc,
  operation,
  previousDoc,
}) => {
  if (context[SKIP_RESEND]) return doc
  if (operation === 'update' && watched.every((key) => doc[key] === previousDoc?.[key])) return doc
  void (async () => {
    // Nothing to do while Newsletters is off or Resend isn't set up
    const config = await getNewsletterConfig()
    if (!config) return
    // After the save that started this has been committed: a sign-up inside a larger save (an
    // order) that's then undone never reaches Resend
    await wait(SETTLE_MS)
    const payload = await getPayload({ config: configPromise })
    const saved = (await payload
      .findByID({ collection: 'subscribers', depth: 0, id: doc.id, overrideAccess: true })
      .catch(() => null)) as Subscriber | null
    if (!saved) return
    try {
      if (previousDoc?.email && previousDoc.email !== saved.email) {
        await deleteContact(config, previousDoc.email)
      }
      const signedUpAgain =
        Boolean(previousDoc?.unsubscribed) &&
        !saved.unsubscribed &&
        saved.consentedAt !== previousDoc?.consentedAt
      // What's saved now, not what this change saved: a later change, or one undone, wins
      await saveContact(config, {
        email: saved.email,
        firstName: saved.firstName,
        lastName: saved.lastName,
        unsubscribed: saved.unsubscribed ? true : signedUpAgain ? false : undefined,
      })
      await note(doc.id, null)
    } catch (err) {
      await note(doc.id, (err as Error).message.slice(0, 300))
    }
  })().catch((err) =>
    // Reading the settings failed: nothing was sent, and the next change tries again
    console.error('Copying a subscriber to Resend failed', err),
  )
  return doc
}

/** Someone deleted here (their data erased) is deleted in Resend too. */
export const forgetInResend: CollectionAfterDeleteHook<Subscriber> = ({ doc, req }) => {
  void (async () => {
    const config = await getNewsletterConfig()
    if (config) await deleteContact(config, doc.email)
  })().catch((err) => req.payload.logger.error({ err, msg: 'Deleting a Resend contact failed' }))
  return doc
}
