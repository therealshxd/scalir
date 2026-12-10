import React from 'react'

import type { SiteSetting } from '@/payload-types'

/** Site settings → Company → Made by credit: its wording and link while it's switched on. */
export const madeByCredit = (credit: SiteSetting['credit']) => {
  const text = credit?.text?.trim()
  const url = credit?.url?.trim()
  return credit?.enabled && text && url ? { text, url } : null
}

/**
 * The agency's link (see `madeByCredit`), for the right of each site's copyright line; the site
 * passes its own classes.
 */
export const MadeByCredit: React.FC<{
  credit: NonNullable<ReturnType<typeof madeByCredit>>
  className?: string
}> = ({ className, credit }) => (
  <a className={className} href={credit.url} rel="noopener" target="_blank">
    {credit.text}
  </a>
)
