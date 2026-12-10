import React from 'react'

import { jsonLd } from './schema'

/** Structured data for search engines. Renders nothing when given nothing. */
export function JsonLd({ data }: { data: unknown }) {
  if (!data) return null
  return <script dangerouslySetInnerHTML={{ __html: jsonLd(data) }} type="application/ld+json" />
}
