import React from 'react'

import { site } from '@/site.config'

// Its own root layout: the email preview page draws a whole email, so none of the site's header,
// footer or styles belong around it.
export default function EmailPreviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={site.locale}>
      <body style={{ background: '#1b1b1b', margin: 0 }}>{children}</body>
    </html>
  )
}

// Rendered on request like every page: nothing may query the database at build time
export const dynamic = 'force-dynamic'
