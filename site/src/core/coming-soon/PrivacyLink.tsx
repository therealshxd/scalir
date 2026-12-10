'use client'

import Link from 'next/link'
import React from 'react'

import { site } from '@/site.config'

import { usePrivacyDialog } from './PrivacyDialog'

/**
 * A link to the privacy policy that opens it as a popup inside a `PrivacyDialog` (the coming soon
 * page, e.g. its footer when the page has no sign-up form), and goes to the page anywhere else.
 */
export function PrivacyLink({ className, label }: { className?: string; label: string }) {
  const openPrivacy = usePrivacyDialog()
  return (
    <Link
      className={className}
      href={site.privacyPolicyPath}
      onClick={(event) => {
        if (!openPrivacy) return
        event.preventDefault()
        openPrivacy()
      }}
    >
      {label}
    </Link>
  )
}
