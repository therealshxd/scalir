import type { Metadata } from 'next'
import Image from 'next/image'
import React from 'react'

import hero from '@/assets/hero.jpg'
import logo from '@/assets/logo.png'
import { CookieSettingsLink } from '@/core/analytics/Analytics'
import { getAnalyticsConfig } from '@/core/analytics/config'
import { getCachedGlobal } from '@/core/cache'
import { comingSoonActive } from '@/core/coming-soon/active'
import { ComingSoonPolicy } from '@/core/coming-soon/ComingSoonPolicy'
import { PrivacyLink } from '@/core/coming-soon/PrivacyLink'
import { mainEmail, mainPhone } from '@/core/contacts'
import { siteName } from '@/core/seo/meta'
import { site } from '@/site.config'

type Props = { searchParams: Promise<{ open?: string }> }

// Shown at every public address while Coming soon → "Show the coming soon page" is on (or the
// server has COMING_SOON=true): src/proxy.ts. The wording is in the Coming soon global; the phone
// number and email are the main ones from Site settings → Company.
export default async function ComingSoonPage({ searchParams }: Props) {
  const [page, settings, { open }] = await Promise.all([
    getCachedGlobal('coming-soon')(),
    getCachedGlobal('site-settings', 1)(),
    searchParams,
  ])
  const consent = getAnalyticsConfig(settings)?.consent
  const phone = mainPhone(settings)
  const email = mainEmail(settings)

  return (
    <ComingSoonPolicy open={open}>
      <main className="cs">
        <Image
          alt=""
          className="cs-photo"
          fetchPriority="high"
          fill
          loading="eager"
          placeholder="blur"
          preload
          sizes="100vw"
          src={hero}
        />
        <div className="cs-content">
          <Image
            alt={settings.legalName || siteName(settings)}
            className="cs-logo"
            loading="eager"
            sizes="120px"
            src={logo}
          />
          <p className="cs-eyebrow">{page.eyebrow}</p>
          <h1 className="cs-title">
            {page.title}
            <span>.</span>
          </h1>
          <p className="cs-tagline">{page.tagline}</p>
          <p className="cs-description">{page.lead}</p>
          {(phone || email) && (
            <ul aria-label={`Contact ${siteName(settings)}`} className="cs-contact">
              {phone && (
                <li>
                  <span className="cs-label">{page.callLabel}</span>
                  <a href={`tel:${phone.dial}`}>{phone.display}</a>
                </li>
              )}
              {email && (
                <li>
                  <span className="cs-label">{page.emailLabel}</span>
                  <a href={`mailto:${email}`}>{email}</a>
                </li>
              )}
            </ul>
          )}
        </div>
        <footer className="cs-footer">
          <span>
            © {new Date().getFullYear()} {settings.legalName || siteName(settings)} · {page.footer}
          </span>
          <span className="cs-links">
            <PrivacyLink label={page.privacyLabel} />
            {consent && <CookieSettingsLink label={consent.wording.settings} />}
          </span>
        </footer>
      </main>
    </ComingSoonPolicy>
  )
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCachedGlobal('coming-soon')()
  return {
    description: page.lead,
    title: `${site.name} | ${page.tagline.replace(/\.$/, '')}`,
    // Once the site is live, a direct visit to /coming-soon stays out of search results
    ...(!(await comingSoonActive()) && { robots: { follow: false, index: false } }),
  }
}
