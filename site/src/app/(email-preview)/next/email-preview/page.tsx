import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'
import React from 'react'

import { isAdmin } from '@/core/access'
import { EmailLivePreview } from '@/core/email/EmailLivePreview'

/**
 * What Live Preview shows beside the Email global in the admin: sample emails in the design,
 * redrawn as the fields change. Editors only.
 */
export default async function EmailPreviewPage() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await headers() })
  if (!isAdmin(user)) {
    return <p style={{ color: '#ffffff', fontFamily: 'sans-serif', padding: 24 }}>Please log in.</p>
  }
  const [design, settings] = await Promise.all([
    payload.findGlobal({ slug: 'email-settings', depth: 1, user, overrideAccess: false }),
    payload.findGlobal({ slug: 'site-settings', depth: 0, select: { socials: true } }),
  ])
  return <EmailLivePreview initialData={design} socials={settings.socials} />
}

export const metadata: Metadata = {
  robots: { follow: false, index: false },
  title: 'Email preview',
}
