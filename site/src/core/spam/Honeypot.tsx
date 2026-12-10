import React, { useId } from 'react'

import { HONEYPOT } from './honeypotField'

/** A field people never see and bots fill in. Every public form has one (checked by checkSpam). */
export function Honeypot() {
  const id = useId()
  return (
    <div aria-hidden="true" className="absolute -left-[9999px]">
      <label htmlFor={`${id}-${HONEYPOT}`}>Website</label>
      <input autoComplete="off" id={`${id}-${HONEYPOT}`} name={HONEYPOT} tabIndex={-1} />
    </div>
  )
}
