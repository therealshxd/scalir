'use client'

import { useField } from '@payloadcms/ui'
import React from 'react'

import { cleanHex } from '../colour'

/** Beside a brand colour's hex box: the system colour picker, showing the colour as a swatch. */
export const ColourPicker: React.FC = () => {
  const { value, setValue } = useField<string>()
  const hex = cleanHex(value)
  return (
    <input
      aria-label="Pick the colour"
      onChange={(e) => setValue(e.target.value)}
      style={{
        background: 'none',
        border: '1px solid var(--theme-elevation-250)',
        borderRadius: 4,
        cursor: 'pointer',
        height: 32,
        marginTop: 6,
        padding: 2,
        width: '100%',
      }}
      type="color"
      value={hex ?? '#ffffff'}
    />
  )
}
