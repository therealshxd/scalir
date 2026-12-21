// The Pages `layout` rule: every page has exactly one page intro (it holds the page's one h1).
// Exported as a plain function so the unit tests and the Pages collection use the same check.

export const PAGE_INTRO_MESSAGE =
  "Each page needs one page intro: it holds the page's main heading."

export const validateLayout = (value: unknown): true | string => {
  const blocks = Array.isArray(value) ? (value as { blockType?: string }[]) : []
  const intros = blocks.filter((block) => block?.blockType === 'pageIntro').length
  return intros === 1 ? true : PAGE_INTRO_MESSAGE
}
