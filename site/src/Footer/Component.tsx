import Link from 'next/link'
import React from 'react'

import { CMSLink } from '@/components/Link'
import { Lines } from '@/components/Lines'
import { MediaImage } from '@/components/MediaImage'
import { SocialLinks } from '@/components/SocialLinks'
import { getGlobal, getSiteSettings } from '@/utilities/getGlobals'
import { CookieSettingsLink } from '@/core/analytics/Analytics'
import { getAnalyticsConfig } from '@/core/analytics/config'
import { contactCards } from '@/core/contacts'
import { MadeByCredit, madeByCredit } from '@/core/credit'

// Ported from the Lovable design's SiteFooter (components/site-shell.tsx)
export async function Footer() {
  const [footer, settings] = await Promise.all([getGlobal('footer', 1), getSiteSettings()])

  const year = new Date().getFullYear()
  const copyright = (footer.copyright || '').replace('{year}', String(year))
  // Only while something needs consent (Site settings → Analytics and Cookie consent)
  const cookieSettings = getAnalyticsConfig(settings)?.consent?.wording.settings
  const credit = madeByCredit(settings.credit)

  return (
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-grid">
          <div className="flex flex-col gap-5">
            <Link aria-label={`${settings.companyName} home`} href="/">
              <MediaImage
                alt={settings.legalName || settings.companyName}
                className="brand-logo"
                resource={settings.logo}
                sizes="100px"
              />
            </Link>
            {footer.strapline && (
              <p className="text-xs leading-6 text-foreground">
                <Lines text={footer.strapline} />
              </p>
            )}
            <SocialLinks socials={settings.socials} />
          </div>
          <nav aria-label="Footer navigation">
            {footer.exploreHeading && <div className="contact-kicker">{footer.exploreHeading}</div>}
            <ul className="footer-links">
              {(footer.exploreLinks || []).map(({ link, id }) => (
                <li key={id}>
                  <CMSLink className="nav-link" {...link} appearance="inline" />
                </li>
              ))}
            </ul>
          </nav>
          <div className="footer-contact">
            {footer.contactHeading && <div className="contact-kicker">{footer.contactHeading}</div>}
            {contactCards(settings).length > 0 && (
              <ul className="footer-contacts">
                {contactCards(settings)
                  .filter((c) => (c.phoneDisplay && c.phoneDial) || c.email)
                  .map((c) => (
                    <li key={c.id}>
                      <span className="footer-email-label">{c.label}</span>
                      {c.phoneDisplay && c.phoneDial && (
                        <a className="footer-phone" href={`tel:${c.phoneDial}`}>
                          {c.phoneDisplay}
                        </a>
                      )}
                      {c.email && (
                        <a className="footer-email" href={`mailto:${c.email}`}>
                          {c.email}
                        </a>
                      )}
                    </li>
                  ))}
              </ul>
            )}
            {settings.address && (
              <p className="footer-address">
                <Lines text={settings.address} />
              </p>
            )}
          </div>
        </div>
        <div className="footer-bottom flex flex-col justify-between gap-3 sm:flex-row">
          <span>{copyright}</span>
          {(footer.legalLinks?.length || footer.bottomLine || cookieSettings || credit) && (
            <span className="flex flex-wrap gap-x-5 gap-y-2">
              {(footer.legalLinks || []).map(({ link, id }) => (
                <CMSLink className="hover:text-primary" key={id} {...link} appearance="inline" />
              ))}
              {cookieSettings && (
                <CookieSettingsLink className="hover:text-primary" label={cookieSettings} />
              )}
              {footer.bottomLine && <span>{footer.bottomLine}</span>}
              {credit && <MadeByCredit className="hover:text-primary" credit={credit} />}
            </span>
          )}
        </div>
      </div>
    </footer>
  )
}
