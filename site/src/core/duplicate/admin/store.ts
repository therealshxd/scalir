// Which item the admin's Duplicate popup is open for. The buttons (the ⋯ menu item, the list's
// button) set it and DuplicateHost draws the popup: a plain store, as the ⋯ menu unmounts its
// items as soon as one is clicked.
import type { DuplicateRequest } from '../useDuplicate'

let current: DuplicateRequest | null = null
const listeners = new Set<() => void>()

const set = (next: DuplicateRequest | null) => {
  current = next
  listeners.forEach((listener) => listener())
}

export const getDuplicateRequest = () => current
export const openDuplicate = (request: DuplicateRequest) => set(request)
export const closeDuplicate = () => set(null)

export const subscribeDuplicate = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
