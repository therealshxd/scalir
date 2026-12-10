'use client'

import { useEffect } from 'react'

import type { DuplicateShape } from '../duplicate/shape'
import { clearEditTarget, setEditTarget } from './editTarget'

export const SetEditTarget: React.FC<{
  collection: string
  id: string
  duplicate?: DuplicateShape
}> = ({ collection, id, duplicate }) => {
  useEffect(() => {
    const mine = { collection, duplicate, id }
    setEditTarget(mine)
    return () => clearEditTarget(mine)
  }, [collection, duplicate, id])
  return null
}
