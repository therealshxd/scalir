import React from 'react'

import { MediaImage } from '@/components/MediaImage'
import { linkHref, linkLabel } from '@/components/Link'
import { getGlobal, getSiteSettings } from '@/utilities/getGlobals'

import { HeaderClient, type NavItem } from './Component.client'

export async function Header() {
  const [header, settings] = await Promise.all([getGlobal('header', 1), getSiteSettings()])

  const items: NavItem[] = (header.navItems || []).flatMap((item): NavItem[] => {
    const href = item.link ? linkHref(item.link) : null
    return href
      ? [{ label: linkLabel(item.link!) || '', href, newTab: item.link?.newTab }]
      : []
  })

  const ctaHref = header.cta?.link ? linkHref(header.cta.link) : null

  return (
    <HeaderClient
      cta={ctaHref ? { href: ctaHref, label: linkLabel(header.cta!.link!) || '' } : null}
      items={items}
      logo={
        <MediaImage
          alt={settings.legalName || settings.companyName}
          className="brand-logo"
          fallback={
            <span className="font-display text-lg font-extrabold">{settings.companyName}</span>
          }
          eager
          resource={settings.logo}
          sizes="100px"
        />
      }
      homeLabel={`${settings.companyName} home`}
    />
  )
}
