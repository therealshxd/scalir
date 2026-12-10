// The document the page on screen was built from, for the admin bar's "Edit …" link and its
// Duplicate button. The page's route says it with <EditTarget> (./EditTarget.tsx); the admin bar
// reads it here. A plain store rather than a context: the admin bar sits beside the page in the
// layout, not around it.
import type { DuplicateShape } from '../duplicate/shape'

export type EditTargetValue = { collection: string; id: string; duplicate?: DuplicateShape }

let current: EditTargetValue | null = null
const listeners = new Set<() => void>()

export const getEditTarget = () => current

export const setEditTarget = (next: EditTargetValue | null) => {
  current = next
  listeners.forEach((listener) => listener())
}

/** Clears the target only if it is still this one: the next page may have set its own already */
export const clearEditTarget = (mine: EditTargetValue) => {
  if (current?.collection === mine.collection && current.id === mine.id) setEditTarget(null)
}

export const subscribeEditTarget = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
