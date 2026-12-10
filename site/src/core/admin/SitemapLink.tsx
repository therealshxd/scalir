'use client'

import { Button } from '@payloadcms/ui'
import React, { useState, useSyncExternalStore } from 'react'

/** Site settings → SEO → Sitemap: the sitemap's address, to open or copy. */
export function SitemapLink() {
  // The admin runs on the site's own address (unknown while rendering on the server)
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  )
  const [copied, setCopied] = useState(false)
  const url = `${origin}/sitemap.xml`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="sitemap-link">
      <code className="sitemap-link__url">{origin ? url : '/sitemap.xml'}</code>
      <div className="sitemap-link__buttons">
        <Button
          buttonStyle="secondary"
          el="anchor"
          margin={false}
          newTab
          size="small"
          url="/sitemap.xml"
        >
          See sitemap
        </Button>
        <Button buttonStyle="secondary" margin={false} onClick={copy} size="small">
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Button
          buttonStyle="subtle"
          el="anchor"
          margin={false}
          newTab
          size="small"
          url="/robots.txt"
        >
          See robots.txt
        </Button>
      </div>
    </div>
  )
}
