'use client'

import { useField } from '@payloadcms/ui'
import React from 'react'

import { brandColours } from '../email/palette'

/** Under a brand colour drop-down: a bar in the chosen colour. */
export const ColourSwatch: React.FC = () => {
  const { value } = useField<string>()
  const hex = brandColours[value]?.hex
  if (!hex) return null
  return (
    <div
      aria-hidden
      style={{
        background: hex,
        border: '1px solid var(--theme-elevation-250)',
        borderRadius: 4,
        height: 14,
        marginTop: 6,
      }}
      title={hex}
    />
  )
}
