'use client'

import React, { useState, useSyncExternalStore } from 'react'

import { coreUi } from '@/core.ui'

import { DuplicateDialog, type DuplicateDialogClasses } from '../duplicate/DuplicateDialog'
import type { DuplicateRequest } from '../duplicate/useDuplicate'
import { getEditTarget, subscribeEditTarget } from './editTarget'

// The popup in the site's own look: the cookie banner's box (which has no padding of its own, as
// the core places the banner), its heading, the form's fields and buttons
const classes: DuplicateDialogClasses = {
  actions: 'mt-6 flex flex-wrap gap-3',
  button: coreUi.button,
  buttonSecondary: coreUi.buttonSecondary,
  dialog: `${coreUi.banner} m-auto w-[min(32rem,calc(100vw-2rem))] p-6 text-left sm:p-8 backdrop:bg-black/60`,
  error: coreUi.error,
  field: 'mt-4',
  heading: coreUi.bannerHeading,
  input: `${coreUi.input} w-full`,
  label: coreUi.label,
  note: `${coreUi.muted} mt-2`,
}

/**
 * The admin bar's Duplicate: shown beside "Edit …" when the page on screen is an item of a
 * collection in `site.duplicate` (its route's <EditTarget>). It opens the same popup as the admin,
 * and the copy opens in the admin.
 */
export const DuplicateButton: React.FC<{ className?: string }> = ({ className }) => {
  const target = useSyncExternalStore(subscribeEditTarget, getEditTarget, () => null)
  const [request, setRequest] = useState<DuplicateRequest | null>(null)
  if (!target?.duplicate) return null
  const { duplicate, id } = target
  return (
    <>
      <button
        className={className}
        onClick={() => setRequest({ id, shape: duplicate })}
        type="button"
      >
        Duplicate {duplicate.singular}
      </button>
      <DuplicateDialog classes={classes} onClose={() => setRequest(null)} request={request} />
    </>
  )
}
