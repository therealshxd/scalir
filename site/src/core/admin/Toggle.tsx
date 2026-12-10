'use client'

import { useField } from '@payloadcms/ui'
import type { CheckboxFieldClientComponent } from 'payload'
import React from 'react'

/** A checkbox drawn as an on/off switch (settings cards, see src/core/fields/card.ts). */
export const Toggle: CheckboxFieldClientComponent = ({ field, path }) => {
  const { setValue, value } = useField<boolean>({ path })
  const label = typeof field.label === 'string' ? field.label : field.name
  const description = typeof field.admin?.description === 'string' ? field.admin.description : null
  const id = `toggle-${path.replace(/\W/g, '-')}`

  return (
    <div className="field-type toggle-field">
      <div className="toggle-field__row">
        <button
          aria-checked={!!value}
          aria-labelledby={`${id}-label`}
          className={`toggle-field__switch${value ? ' toggle-field__switch--on' : ''}`}
          id={id}
          onClick={() => setValue(!value)}
          role="switch"
          type="button"
        >
          <span className="toggle-field__knob" />
        </button>
        <label className="toggle-field__label" htmlFor={id} id={`${id}-label`}>
          {label}
          <span className="toggle-field__state">{value ? 'On' : 'Off'}</span>
        </label>
      </div>
      {description && <div className="field-description">{description}</div>}
    </div>
  )
}
