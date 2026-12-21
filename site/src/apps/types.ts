import type { ResolvedStart } from './image-optimiser/start'

/** What an app's server-rendered shell gets (one per App section) */
export type ShellProps = {
  /** The section's id, so links like /#tool land on it */
  anchor: string
  start: ResolvedStart
  /** The full app's address (src/utilities/fullAppUrl.ts) */
  fullAppUrl: string
  showFullApp: boolean
  /** The text shown above the tool, when the editor wrote one */
  note?: string | null
}
