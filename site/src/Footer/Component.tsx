import Link from 'next/link'
import React from 'react'

import { Lines } from '@/components/Lines'
import { linkHref, linkLabel } from '@/components/Link'
import { CookieSettingsLink } from '@/core/analytics/Analytics'
import { getAnalyticsConfig } from '@/core/analytics/config'
import { MadeByCredit, madeByCredit } from '@/core/credit'
import { getGlobal, getSiteSettings } from '@/utilities/getGlobals'

// The sunken footer (design/comps/site-*.html): brand and strapline, then the link columns edited
// in the Footer global, then a base line.
export async function Footer() {
  const [footer, settings] = await Promise.all([getGlobal('footer', 1), getSiteSettings()])

  const year = new Date().getFullYear()
  const copyright = (footer.copyright || '').replace('{year}', String(year))
  // Only while something needs consent (Site settings → Analytics and Cookie consent)
  const cookieSettings = getAnalyticsConfig(settings)?.consent?.wording.settings
  const credit = madeByCredit(settings.credit)
  const columns = (footer.columns || []).filter((c) => c.links?.length)

  return (
    <footer className="st-footer">
      <div className="st-wrap">
        <div className="st-footer-grid">
          <div className="st-footer-about">
            <Link className="st-brand" href="/">
              {/* eslint-disable-next-line @next/next/no-img-element -- a 28 px mark, nothing to optimise */}
              <img alt="" height={28} src="/brand/scalir-mark.png" width={28} />
              {settings.companyName}
            </Link>
            {footer.strapline && (
              <p>
                <Lines text={footer.strapline} />
              </p>
            )}
          </div>
          {columns.map((column, i) => (
            <nav aria-label={`${column.heading} links`} key={column.id ?? i}>
              <p>{column.heading}</p>
              <ul>
                {(column.links || []).map(({ link, id }, j) => {
                  const href = link ? linkHref(link) : null
                  return href ? (
                    <li key={id ?? j}>
                      <Link
                        href={href}
                        {...(link.newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
                      >
                        {linkLabel(link)}
                      </Link>
                    </li>
                  ) : null
                })}
              </ul>
            </nav>
          ))}
        </div>
        <div className="st-footer-base">
          <span>{[copyright, footer.bottomLine].filter(Boolean).join(' · ')}</span>
          {(cookieSettings || credit) && (
            <span className="st-footer-extra">
              {cookieSettings && <CookieSettingsLink label={cookieSettings} />}
              {credit && <MadeByCredit credit={credit} />}
            </span>
          )}
        </div>
      </div>
    </footer>
  )
}
