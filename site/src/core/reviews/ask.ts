import type { PlaceReviews } from './place'

// The browser's side of /next/place-reviews. Each look is one Google counts, so the pages of a visit
// share one answer. It's only in the open page's memory, never stored (Google's terms), and for an
// hour at most: a page can stay open for days.

const HOUR = 60 * 60_000

let kept: { at: number; answer: Promise<PlaceReviews | null> } | null = null

/** The rating and reviews, or null when they can't be had */
export function askForReviews(): Promise<PlaceReviews | null> {
  if (kept && Date.now() - kept.at < HOUR) return kept.answer
  const asked = { at: Date.now(), answer: ask() }
  kept = asked
  return asked.answer

  async function ask() {
    const res = await fetch('/next/place-reviews', { method: 'POST' }).catch(() => null)
    const found = res?.ok ? ((await res.json().catch(() => null)) as PlaceReviews | null) : null
    // This visitor's lookups for the day used up (429) stays so; anything else may work on the next page
    if (!found && res?.status !== 429 && kept === asked) kept = null
    return found
  }
}
