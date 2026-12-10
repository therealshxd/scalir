import type { Metadata, Viewport } from 'next'
import React from 'react'

import { Analytics } from '@/core/analytics/Analytics'
import { storedConsent } from '@/core/analytics/storedConsent'
import { getAnalyticsConfig } from '@/core/analytics/config'
import { getCachedGlobal } from '@/core/cache'
import { siteMetadata } from '@/core/seo/meta'
import { CaptchaProvider } from '@/core/spam/Captcha'
import { getPublicCaptcha } from '@/core/spam/captcha'
import { manrope, sora } from '@/fonts'

import './coming-soon.css'

// Its own root layout, separate from (frontend), so the coming soon page and the unsubscribe page
// carry none of the site's header, footer or admin bar.
export default async function ComingSoonLayout({ children }: { children: React.ReactNode }) {
  const analytics = getAnalyticsConfig(await getCachedGlobal('site-settings', 1)())
  return (
    <html className={`${manrope.variable} ${sora.variable}`} lang="en-GB">
      <body>
        <CaptchaProvider captcha={await getPublicCaptcha()}>{children}</CaptchaProvider>
        {analytics && <Analytics config={analytics} stored={await storedConsent()} />}
      </body>
    </html>
  )
}

// Render every page on request: Dokploy's Docker build can't reach Postgres, so nothing may query
// the database at build time (core/docs/LESSONS.md).
export const dynamic = 'force-dynamic'

export const viewport: Viewport = {
  themeColor: '#0d1218',
}

// Noindex, Search Console and Bing codes and the defaults, from Site settings → SEO
export async function generateMetadata(): Promise<Metadata> {
  return siteMetadata()
}
