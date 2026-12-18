import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { type CollectionSlug, getPayload } from 'payload'
import React from 'react'

import { LivePreviewListener } from '@/components/LivePreviewListener'
import { isFullAdmin } from '@/core/access'
import { hasModule } from '@/core/modules'
import { renderNewsletter } from '@/core/newsletters/render'
import type { NewsletterDoc } from '@/core/newsletters/types'

type Args = { params: Promise<{ id: string }> }

const message = (text: string) => (
  <p style={{ color: '#f5f5f5', fontFamily: 'sans-serif', padding: 24 }}>{text}</p>
)

/**
 * What Live Preview shows beside a newsletter in the admin: the latest draft as the email, with a
 * sample name, redrawn each time the draft saves itself. Editors only.
 */
export default async function NewsletterPreviewPage({ params }: Args) {
  if (!hasModule('newsletters')) notFound()
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await headers() })
  if (!isFullAdmin(user)) return message('Please log in.')
  const { id } = await params
  const newsletter = (await payload
    .findByID({
      // Only with the module: the slug isn't in the generated types without it
      collection: 'newsletters' as CollectionSlug,
      depth: 2,
      draft: true,
      id,
      overrideAccess: false,
      user,
    })
    .catch(() => null)) as NewsletterDoc | null
  if (!newsletter) return message('Save the newsletter to see it here.')
  const html = await renderNewsletter(payload, newsletter, {
    firstName: (user as { name?: string }).name?.split(' ')[0],
    kind: 'sample',
  })
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <LivePreviewListener />
      <p
        style={{
          background: '#1b1b1b',
          color: '#f5f5f5',
          fontFamily: 'system-ui, sans-serif',
          fontSize: 13,
          margin: 0,
          padding: '12px 16px',
        }}
      >
        Subject: {newsletter.subject || '(none yet)'}
      </p>
      <iframe
        sandbox=""
        srcDoc={html}
        style={{ border: 0, flex: 1, width: '100%' }}
        title="Newsletter"
      />
    </div>
  )
}

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: 'Newsletter preview',
}
