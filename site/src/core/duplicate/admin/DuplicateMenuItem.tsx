'use client'

import { PopupList, useAuth, useConfig, useDocumentInfo, useEditDepth } from '@payloadcms/ui'
import React from 'react'

import { canDuplicate, duplicateShape } from '../shape'
import { openDuplicate } from './store'

/**
 * "Duplicate…" in the edit screen's ⋯ menu, in place of Payload's own (hidden in core.scss), for
 * a saved item someone may create more of.
 */
export const DuplicateMenuItem: React.FC = () => {
  const { collectionSlug, id } = useDocumentInfo()
  const { permissions } = useAuth()
  const { getEntityConfig } = useConfig()
  // Above 1 inside a document drawer (a related item opened over the page)
  const inDrawer = useEditDepth() > 1

  if (
    !collectionSlug ||
    id == null ||
    !canDuplicate({ collection: collectionSlug, id, inDrawer, permissions })
  )
    return null
  const config = getEntityConfig({ collectionSlug })
  if (!config) return null

  return (
    <PopupList.Button
      id="action-duplicate-with-name"
      onClick={() =>
        openDuplicate({
          id,
          note: 'Unsaved changes on this screen are not copied: save them first if you want them.',
          shape: duplicateShape(config),
        })
      }
    >
      Duplicate…
    </PopupList.Button>
  )
}
