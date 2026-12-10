'use client'

import { FieldLabel, SelectInput, useField } from '@payloadcms/ui'
import React, { useMemo } from 'react'

import { brandFontClasses } from '../fonts'
import { GOOGLE_FONTS, googleFontFaces } from '../googleFonts'
import { FONT_KEYS, FONTS, fontLabel, fontStack, isFontKey } from '../library'

/**
 * A brand font: type to search the 13 library fonts and every Google font (~1,260), then a line
 * set in the chosen one. A Google font is loaded from this site's own /next/fonts, never Google.
 */
export const FontPicker: React.FC<{ field?: { label?: string }; path: string }> = ({ field, path }) => {
  const { value, setValue, showError, errorMessage } = useField<string>({ path })
  const options = useMemo(
    () => [
      ...FONT_KEYS.map((key) => ({ label: `${FONTS[key].label} (library)`, value: key })),
      ...[...GOOGLE_FONTS.values()].filter((f) => !isLibraryKey(f.key)).map((f) => ({ label: f.family, value: f.key })),
    ],
    [],
  )
  const faces = value && !isLibraryKey(value) ? googleFontFaces(value) : ''
  return (
    <div className={`field-type ${brandFontClasses}`} style={{ flex: 1 }}>
      <FieldLabel label={field?.label ?? 'Font'} path={path} />
      <SelectInput
        isClearable
        name={path}
        onChange={(option) => setValue((option as { value?: string } | null)?.value ?? null)}
        options={options}
        path={path}
        showError={showError}
        value={value ?? undefined}
      />
      {showError && errorMessage && <p style={{ color: 'var(--theme-error-500)' }}>{errorMessage}</p>}
      {faces && <style dangerouslySetInnerHTML={{ __html: faces }} />}
      {isFontKey(value) && (
        <p style={{ fontFamily: fontStack(value), fontSize: 22, margin: '8px 0 0' }}>
          {fontLabel(value)}: Quality work, fairly priced
        </p>
      )}
    </div>
  )
}

const isLibraryKey = (key: string) => (FONT_KEYS as string[]).includes(key)
