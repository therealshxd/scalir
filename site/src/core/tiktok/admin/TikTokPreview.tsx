'use client'

import { useFormFields } from '@payloadcms/ui'
import React from 'react'

import { parseTikTokLink, tiktokPlayerUrl } from '../links'

/**
 * Under a TikTok video's link: TikTok's player for it, to check it's the right video. A share link
 * shows once saved, when it has been followed to its video.
 */
export function TikTokPreview() {
  const url = useFormFields(([fields]) => fields.url?.value)
  const link = parseTikTokLink(url)
  if (!link) return null
  return (
    <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
      {link.kind === 'short' ? (
        <p className="field-description">Save to see the video it opens.</p>
      ) : (
        <iframe
          allow="encrypted-media; fullscreen; picture-in-picture"
          src={tiktokPlayerUrl(link.id)}
          style={{
            aspectRatio: '9 / 16',
            border: 0,
            borderRadius: 4,
            display: 'block',
            maxWidth: '100%',
            width: 280,
          }}
          title="The video on TikTok"
        />
      )}
    </div>
  )
}
