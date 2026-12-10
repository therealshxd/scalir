'use client'

import { useField, useFormFields } from '@payloadcms/ui'
import React from 'react'

import { cleanHex } from '../colour'
import { LABELS } from '../library'
import { textureSamples } from '../textures'
import { join, useBrandPath } from './useBrandPath'

/** Under the texture drop-down: every pattern as a swatch in the brand's Accent; click to pick. */
export const TexturePicker: React.FC = () => {
  const { value, setValue } = useField<string>()
  const base = useBrandPath(2)
  const colour = useFormFields(
    ([fields]) =>
      cleanHex(fields[join(base, 'colours.accent')]?.value) ??
      cleanHex(fields[join(base, 'colours.primary')]?.value) ??
      '#333333',
  )
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
      {textureSamples(colour).map(({ pattern, image }) => (
        <button
          aria-label={LABELS.texture[pattern]}
          aria-pressed={value === pattern}
          key={pattern}
          onClick={() => setValue(pattern)}
          style={{
            backgroundColor: '#fff',
            backgroundImage: image,
            border: value === pattern ? '2px solid var(--theme-text)' : '1px solid var(--theme-elevation-250)',
            borderRadius: 4,
            cursor: 'pointer',
            height: 44,
            width: 56,
          }}
          title={LABELS.texture[pattern]}
          type="button"
        />
      ))}
    </div>
  )
}
