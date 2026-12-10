'use client'

import { useConfig } from '@payloadcms/ui'
import React, { useSyncExternalStore } from 'react'

import { DuplicateDialog, type DuplicateDialogClasses } from '../DuplicateDialog'
import { closeDuplicate, getDuplicateRequest, subscribeDuplicate } from './store'

// Drawn in Payload's look (src/core/admin/core.scss → .sd-duplicate)
const classes: DuplicateDialogClasses = {
  actions: 'sd-duplicate__actions',
  button: 'btn btn--style-primary btn--size-medium',
  buttonSecondary: 'btn btn--style-secondary btn--size-medium',
  dialog: 'sd-duplicate',
  error: 'sd-duplicate__error',
  field: 'sd-duplicate__field',
  heading: 'sd-duplicate__heading',
  input: 'sd-duplicate__input',
  label: 'sd-duplicate__label',
  note: 'sd-duplicate__note',
}

/**
 * The admin's Duplicate popup, mounted once around the whole admin (a Payload provider, added by
 * duplicatePlugin) and opened by the ⋯ menu item and the list's button through ./store.ts.
 */
export const DuplicateHost: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const request = useSyncExternalStore(subscribeDuplicate, getDuplicateRequest, () => null)
  const {
    config: { routes },
  } = useConfig()
  return (
    <>
      {children}
      <DuplicateDialog
        adminRoute={routes.admin}
        apiRoute={routes.api}
        classes={classes}
        onClose={closeDuplicate}
        request={request}
      />
    </>
  )
}
