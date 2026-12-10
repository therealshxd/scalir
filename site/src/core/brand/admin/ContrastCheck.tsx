'use client'

import { useFormFields } from '@payloadcms/ui'
import React from 'react'

import { contrastProblems, deriveColours } from '../colour'
import { join, useBrandPath } from './useBrandPath'

/** Under the colours: the colours worked out from them, and any pair that's hard to read. */
export const ContrastCheck: React.FC = () => {
  const base = useBrandPath(2)
  const colours = useFormFields(([fields]) => ({
    primary: fields[join(base, 'colours.primary')]?.value as string | undefined,
    accent: fields[join(base, 'colours.accent')]?.value as string | undefined,
    dark: fields[join(base, 'colours.dark')]?.value as string | undefined,
    light: fields[join(base, 'colours.light')]?.value as string | undefined,
    pageBackground: fields[join(base, 'colours.pageBackground')]?.value as 'light' | 'dark',
  }))
  const c = deriveColours(colours)
  if (!c) return null
  const problems = contrastProblems(colours)
  const swatches: [string, string, string][] = [
    ['Page', c.background, c.foreground],
    ['Tinted section', c.secondary, c.foreground],
    ['Button', c.primary, c.primaryForeground],
    ['Accent', c.accent, c.accentForeground],
    ['Dark section', c.dark, c.darkForeground],
  ]
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {swatches.map(([label, background, text]) => (
          <div
            key={label}
            style={{
              background,
              border: '1px solid var(--theme-elevation-250)',
              borderRadius: 4,
              color: text,
              fontSize: 13,
              padding: '10px 14px',
            }}
          >
            {label}{' '}
            <span style={{ color: label === 'Page' ? c.muted : text, opacity: label === 'Page' ? 1 : 0.85 }}>
              Aa
            </span>
          </div>
        ))}
      </div>
      <p style={{ color: problems.length ? 'var(--theme-error-500)' : 'var(--theme-success-500)', marginTop: 8 }}>
        {problems.length ? problems.join(' ') : 'Every pair is easy to read (WCAG AA).'}
      </p>
    </div>
  )
}
