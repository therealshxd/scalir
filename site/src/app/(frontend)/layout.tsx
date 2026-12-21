import type { Metadata } from 'next'
import { cookies, draftMode } from 'next/headers'
import React from 'react'

import { AdminBar } from '@/components/AdminBar'
import { Analytics } from '@/core/analytics/Analytics'
import { storedConsent } from '@/core/analytics/storedConsent'
import { getAnalyticsConfig } from '@/core/analytics/config'
import { getCachedGlobal } from '@/core/cache'
import { JsonLd } from '@/core/seo/JsonLd'
import { siteMetadata } from '@/core/seo/meta'
import { organisationSchema } from '@/core/seo/schema'
import { CaptchaProvider } from '@/core/spam/Captcha'
import { getPublicCaptcha } from '@/core/spam/captcha'
import { manrope, sora } from '@/fonts'
import { Footer } from '@/Footer/Component'
import { Header } from '@/Header/Component'
import { getGlobal } from '@/utilities/getGlobals'
import { getHomeDescription } from '@/utilities/queries'
import { hashRedirectScript } from '@/utilities/hashRedirect'
import { siteGraph } from '@/utilities/siteGraph'
import { cn } from '@/utilities/ui'

import './globals.css'

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { isEnabled } = await draftMode()
  const [settings, footer, description] = await Promise.all([
    getCachedGlobal('site-settings', 1)(),
    getGlobal('footer', 1),
    getHomeDescription(),
  ])
  const analytics = getAnalyticsConfig(settings)
  // The business, from Site settings, the home page description and the footer strapline
  // (src/core/seo/schema.ts)
  const organisation = siteGraph({
    // Inlined at build time from apps/image-optimiser/package.json (next.config.ts)
    softwareVersion: process.env.SCALIR_APP_VERSION ?? '',
    base: organisationSchema(settings, {
      description,
      slogan: footer.strapline,
    }),
  })
  // The admin bar (and its login check) is only for people logged in to the
  // admin; visitors don't download it
  const loggedIn = (await cookies()).has('payload-token')

  return (
    <html className={cn(manrope.variable, sora.variable)} lang="en-GB">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        {loggedIn && <AdminBar adminBarProps={{ preview: isEnabled }} />}
        <CaptchaProvider captcha={await getPublicCaptcha()}>
          <Header />
          <main id="main-content" tabIndex={-1}>
            {children}
          </main>
          <Footer />
        </CaptchaProvider>
        <JsonLd data={organisation} />
        {/* Old #/features links: today's site rewrites them to /features, so this one does too */}
        <script dangerouslySetInnerHTML={{ __html: hashRedirectScript }} />
        {analytics && <Analytics config={analytics} stored={await storedConsent()} />}
      </body>
    </html>
  )
}

// Render on request rather than at build time: the Dokploy Docker build
// can't reach the database (a separate service), so nothing may query it
// during `next build`. Admin edits also show immediately.
export const dynamic = 'force-dynamic'

// Noindex, Search Console and Bing codes and the defaults, from Site settings → SEO
export async function generateMetadata(): Promise<Metadata> {
  return siteMetadata()
}
