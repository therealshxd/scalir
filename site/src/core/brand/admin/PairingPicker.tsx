'use client'

import { useForm } from '@payloadcms/ui'
import React from 'react'

import { brandFontClasses } from '../fonts'
import { FONTS, fontStack, PAIRINGS } from '../library'
import { join, useBrandPath } from './useBrandPath'

/** The 8 tested pairings, each drawn in its own fonts; picking one fills in the fonts below. */
export const PairingPicker: React.FC = () => {
  const base = useBrandPath(2)
  const { dispatchFields, setModified } = useForm()

  const pick = (pairing: (typeof PAIRINGS)[number]) => {
    const set = (path: string, value: unknown) =>
      dispatchFields({ type: 'UPDATE', path: join(base, path), value })
    set('fonts.heading', pairing.heading)
    set('fonts.body', pairing.body)
    set('fonts.headingWeight', String(pairing.weight))
    set('fonts.headingCase', pairing.case)
    setModified(true)
  }

  return (
    <div className={brandFontClasses} style={{ marginBottom: 20 }}>
      <p style={{ marginBottom: 8 }}>Start from a pairing</p>
      <div style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
        {PAIRINGS.map((p) => (
          <button
            key={p.key}
            onClick={() => pick(p)}
            style={{
              background: 'var(--theme-elevation-50)',
              border: '1px solid var(--theme-elevation-250)',
              borderRadius: 4,
              color: 'var(--theme-text)',
              cursor: 'pointer',
              padding: '10px 12px',
              textAlign: 'left',
            }}
            title={`Suits ${p.suits}`}
            type="button"
          >
            <span
              style={{
                display: 'block',
                fontFamily: fontStack(p.heading),
                fontSize: 20,
                fontWeight: p.weight,
                textTransform: p.case === 'uppercase' ? 'uppercase' : 'none',
              }}
            >
              {p.label}
            </span>
            <span style={{ display: 'block', fontFamily: fontStack(p.body), fontSize: 13 }}>
              {FONTS[p.heading].label} and {FONTS[p.body].label}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
