'use client'

import React, { useSyncExternalStore } from 'react'

import { currentAttribution } from './client'
import { ATTRIBUTION_FIELD } from './fields'

const subscribe = () => () => {}
const read = () => {
  const attribution = currentAttribution()
  return attribution ? JSON.stringify(attribution) : ''
}

/**
 * The campaign tags the visitor arrived with, as a hidden field. Every form that saves a lead
 * carries one (the core's forms and sign-ups; a site's quotes and bookings); the server reads it
 * with `attributionFrom(formData)`. Empty on the server, filled in once the page is in the browser.
 */
export function AttributionField() {
  const value = useSyncExternalStore(subscribe, read, () => '')
  return value ? <input name={ATTRIBUTION_FIELD} type="hidden" value={value} /> : null
}
