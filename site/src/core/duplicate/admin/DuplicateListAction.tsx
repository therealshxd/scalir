'use client'

import { Button, useAuth, useConfig, useListDrawerContext, useSelection } from '@payloadcms/ui'
import React from 'react'

import { canDuplicate, duplicateShape } from '../shape'
import { openDuplicate } from './store'

/**
 * Above the list: "Duplicate…" when exactly one row is ticked. Several ticked rows are copied one
 * at a time, so the button stays hidden for them.
 */
export const DuplicateListAction: React.FC<{ collection: string }> = ({ collection }) => {
  const { selectedIDs } = useSelection()
  const { permissions } = useAuth()
  const { getEntityConfig } = useConfig()
  const { isInDrawer } = useListDrawerContext()

  const id = selectedIDs.length === 1 ? selectedIDs[0] : null
  if (id == null || !canDuplicate({ collection, id, inDrawer: isInDrawer, permissions }))
    return null
  const config = getEntityConfig({ collectionSlug: collection })
  if (!config) return null
  const shape = duplicateShape(config)

  return (
    <div className="sd-duplicate-list">
      <Button
        buttonStyle="secondary"
        margin={false}
        onClick={() => openDuplicate({ id, shape })}
        size="small"
      >
        Duplicate the ticked {shape.singular}…
      </Button>
    </div>
  )
}
