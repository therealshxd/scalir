'use client'

import { useRowLabel } from '@payloadcms/ui'
import React from 'react'

import { findPlatform, socialPlatforms } from '../platforms'

type Row = { platform?: string | null; label?: string | null }

/** Each social's card heading in Site settings: the platform, and its button text if any. */
export const SocialRowLabel: React.FC = () => {
  const { data, rowNumber } = useRowLabel<Row>()
  const platform = findPlatform(socialPlatforms, data?.platform)?.label
  if (!platform) return <span>Social {(rowNumber ?? 0) + 1}</span>
  return (
    <span>
      {platform}
      {data?.label ? ` · "${data.label}"` : ' · icon only'}
    </span>
  )
}
