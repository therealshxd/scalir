import React from 'react'

import { linkHref, linkLabel } from '@/components/Link'
import { fullAppUrl } from '@/utilities/fullAppUrl'
import { getGlobal } from '@/utilities/getGlobals'

import { HeaderClient, type NavItem } from './Component.client'

export async function Header() {
  const header = await getGlobal('header', 1)

  const items: NavItem[] = (header.navItems || []).flatMap((item): NavItem[] => {
    const href = item.link ? linkHref(item.link) : null
    return href
      ? [
          {
            label: linkLabel(item.link!) || '',
            href,
            badge: item.badge,
            newTab: item.link?.newTab,
          },
        ]
      : []
  })

  // "Open full app": the address is the full app's (fullAppUrl(), server side); the button's
  // words come from the Header global's call-to-action link label
  const ctaLabel = header.cta?.link ? linkLabel(header.cta.link) : null

  return (
    <HeaderClient
      cta={ctaLabel ? { href: fullAppUrl(), label: ctaLabel } : null}
      items={items}
    />
  )
}
