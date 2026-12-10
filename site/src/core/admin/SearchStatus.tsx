import React from 'react'

import { comingSoonActive } from '@/core/coming-soon/active'
import { isNoindex } from '@/core/flags'

/** Site settings → SEO → Search engines: what this server's own flags add to the switch. */
export async function SearchStatus() {
  const notes = [
    isNoindex() &&
      'This server is staging (NOINDEX=true), so the site stays hidden from search engines whatever the switch says.',
    (await comingSoonActive()) &&
      'The coming soon page is up (Coming soon → "Show the coming soon page", or COMING_SOON=true on the server), so the sitemap only lists the home page.',
  ].filter(Boolean)
  if (!notes.length) return null
  return (
    <div className="settings-card__note">
      {notes.map((note) => (
        <p key={String(note)}>{note}</p>
      ))}
    </div>
  )
}
