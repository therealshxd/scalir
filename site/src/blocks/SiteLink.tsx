import Link from 'next/link'
import React from 'react'

import { linkHref, linkLabel, type CMSLinkType } from '@/components/Link'

/** Internal paths use the client router; any other address (such as the full app's) a plain <a>. */
export const isPlainHref = (href: string) => /^[a-z][a-z0-9+.-]*:/i.test(href)

export const SiteLink: React.FC<{
  link?: CMSLinkType | null
  className?: string
  children?: React.ReactNode
}> = ({ link, className, children }) => {
  if (!link) return null
  const href = linkHref(link)
  if (!href) return null
  const label = children ?? linkLabel(link)
  const external = link.newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}
  return isPlainHref(href) ? (
    <a className={className} href={href} {...external}>
      {label}
    </a>
  ) : (
    <Link className={className} href={href} {...external}>
      {label}
    </Link>
  )
}
