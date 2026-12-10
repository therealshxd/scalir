import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { SKIP_RESEND } from '@/core/newsletters/constants'
import { getNewsletterConfig, verifyWebhook } from '@/core/newsletters/resend'

// POST /next/resend-webhook (the newsletters module): Resend's contact.updated events (resend.com → Webhooks, signing
// secret in Email → Newsletter). Someone who unsubscribed in Resend (its link in a newsletter, or
// their mail app's one-click unsubscribe) is unsubscribed here too. It never subscribes anyone.
export async function POST(request: Request): Promise<Response> {
  const config = await getNewsletterConfig()
  if (!config?.webhookSecret) return new Response('Not set up', { status: 404 })
  const body = await request.text()
  const signed = verifyWebhook(config.webhookSecret, body, {
    id: request.headers.get('svix-id'),
    signature: request.headers.get('svix-signature'),
    timestamp: request.headers.get('svix-timestamp'),
  })
  if (!signed) return new Response('Bad signature', { status: 401 })

  let event: { type?: string; data?: { email?: string; unsubscribed?: boolean } }
  try {
    event = JSON.parse(body)
  } catch {
    return new Response('Bad body', { status: 400 })
  }
  const email = event.data?.email?.toLowerCase()
  if (event.type !== 'contact.updated' || event.data?.unsubscribed !== true || !email) {
    return Response.json({ ok: true })
  }
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'subscribers',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { email: { equals: email } },
  })
  const subscriber = docs[0]
  if (subscriber && !subscriber.unsubscribed) {
    await payload.update({
      collection: 'subscribers',
      // Resend already has it: don't copy it back
      context: { [SKIP_RESEND]: true },
      data: { unsubscribed: true },
      id: subscriber.id,
      overrideAccess: true,
    })
  }
  return Response.json({ ok: true })
}
