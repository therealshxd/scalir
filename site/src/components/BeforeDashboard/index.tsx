import { Banner } from '@payloadcms/ui/elements/Banner'
import Link from 'next/link'
import React from 'react'

import { SeedButton } from './SeedButton'
import './index.scss'
import { site } from '@/site.config'

const baseClass = 'before-dashboard'

const BeforeDashboard: React.FC = () => {
  return (
    <div className={baseClass}>
      <Banner className={`${baseClass}__banner`} type="success">
        <h4>{site.name} website</h4>
      </Banner>
      <ul className={`${baseClass}__instructions`}>
        <li>
          <strong>Pages</strong> are built from sections (blocks).
          Every section can be edited, reordered or hidden with its “Hide this section” box.
        </li>
        <li>
          Company details, the contact cards (each department’s phone and email), spam protection,
          SEO, analytics, cookie consent are in{' '}
          <Link href="/admin/globals/site-settings">Site settings</Link>. How emails look and who
          gets form notifications are in <Link href="/admin/globals/email-settings">Email</Link>;
          the launch switch and the holding page’s wording in{' '}
          <Link href="/admin/globals/coming-soon">Coming soon</Link>.
        </li>
        <li>
          <a href="/" target="_blank">
            View the website
          </a>
          .
        </li>
        {/* Only while ALLOW_SEED=true on the server (staging setup); hidden afterwards */}
        {process.env.ALLOW_SEED === 'true' && (
          <li>
            <SeedButton />
            {' replaces all content with the starter content. '}
            <strong>It deletes existing pages, FAQs and media</strong> (form submissions and
            users are kept). Remove ALLOW_SEED from the app
            afterwards.
          </li>
        )}
      </ul>
    </div>
  )
}

export default BeforeDashboard
