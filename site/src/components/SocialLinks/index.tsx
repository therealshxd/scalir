import React from 'react'

import type { SiteSetting } from '@/payload-types'
import { SocialLinks as CoreSocialLinks } from '@/core/SocialLinks'

/** The core's social buttons (src/core/SocialLinks.tsx), styled like the footer in the design. */
export function SocialLinks({ socials }: { socials: SiteSetting['socials'] }) {
  return (
    <CoreSocialLinks
      buttonClassName="rounded-sm border border-primary text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
      socials={socials}
    />
  )
}
