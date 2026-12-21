// What the image tool shows before its bundle loads: the goal, the format and the one-line recipe
// it will start with, worked out from the same options `mount()` gets. The table below mirrors the
// tool's five goals (apps/image-optimiser/src/core/goals.ts); the site never imports the tool's
// source, so tests/unit/image-optimiser-start.test.ts compares the two when the source is there.

export type GoalId = 'web' | 'email' | 'social' | 'tiny' | 'best'
export type FormatId = 'auto' | 'jpeg' | 'png' | 'webp' | 'avif'

type Recipe = { maxDim: number; maxMB: number; outputFormat: FormatId; qualityFloor: number }

export const GOALS: readonly { id: GoalId; label: string; settings: Recipe }[] = [
  { id: 'web', label: 'Website', settings: { maxDim: 1920, maxMB: 1, outputFormat: 'webp', qualityFloor: 60 } },
  { id: 'email', label: 'Email', settings: { maxDim: 1600, maxMB: 1, outputFormat: 'jpeg', qualityFloor: 60 } },
  { id: 'social', label: 'Social', settings: { maxDim: 1080, maxMB: 0.5, outputFormat: 'jpeg', qualityFloor: 60 } },
  { id: 'tiny', label: 'Smallest', settings: { maxDim: 1000, maxMB: 0.5, outputFormat: 'webp', qualityFloor: 55 } },
  { id: 'best', label: 'Best quality', settings: { maxDim: 3000, maxMB: 3, outputFormat: 'auto', qualityFloor: 75 } },
]

export const FORMATS: readonly { id: FormatId; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'jpeg', label: 'JPG' },
  { id: 'png', label: 'PNG' },
  { id: 'webp', label: 'WebP' },
  { id: 'avif', label: 'AVIF' },
]

/** A size at or above this is "Full size" (the tool's own threshold) */
export const NO_RESIZE = 100000

const FORMAT_NAME: Record<FormatId, string> = {
  auto: 'the best format for each image',
  jpeg: 'JPG',
  png: 'PNG',
  webp: 'WebP',
  avif: 'AVIF',
}

/** The block's start options as stored: empty fields are null (or missing) */
export type StartOptions = {
  goal?: string | null
  format?: string | null
  maxDim?: number | null
  maxMB?: number | null
  qualityFloor?: number | null
}

export type ResolvedStart = {
  /** The pressed goal, or null once a setting no longer matches one */
  goal: GoalId | null
  goalLabel: string | null
  outputFormat: FormatId
  maxDim: number
  maxMB: number
  qualityFloor: number
  recipe: string
}

const isGoal = (v: unknown): v is GoalId => GOALS.some((g) => g.id === v)
const isFormat = (v: unknown): v is FormatId => FORMATS.some((f) => f.id === v)

/** The embed's own rules for a setting: a finite number, at least `min`, else ignored */
const valid = (v: unknown, min: number, max = Infinity): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

/**
 * The tool's start, in its order: the goal (default Website), then the format, then `settings`.
 * A setting that differs from what the goal gave clears the goal (the tool's `update` does the
 * same), so the pressed pill and the recipe match what the tool will show.
 */
export function resolveStart(options: StartOptions = {}): ResolvedStart {
  const goal = GOALS.find((g) => g.id === (isGoal(options.goal) ? options.goal : 'web'))!
  let current: Recipe = { ...goal.settings }
  let goalId: GoalId | null = goal.id
  if (isFormat(options.format)) current = { ...current, outputFormat: options.format }

  const patch: Partial<Recipe> = {}
  if (valid(options.maxDim, 1)) patch.maxDim = options.maxDim
  if (valid(options.maxMB, 0.1)) patch.maxMB = options.maxMB
  if (valid(options.qualityFloor, 1, 100)) patch.qualityFloor = options.qualityFloor
  for (const key of Object.keys(patch) as (keyof Recipe)[]) {
    if (patch[key] !== current[key]) {
      current = { ...current, [key]: patch[key] }
      goalId = null
    }
  }

  const size = current.maxDim >= NO_RESIZE ? 'Full size' : `Up to ${current.maxDim} px`
  const recipe = `${size}, under ${Number(current.maxMB.toFixed(2))} MB each, saved as ${FORMAT_NAME[current.outputFormat]}.`
  return {
    goal: goalId,
    goalLabel: goalId ? goal.label : null,
    ...current,
    recipe,
  }
}
