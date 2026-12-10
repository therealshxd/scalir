import type { Block } from 'payload'

import type { NewsletterContext } from '@/core/newsletters/render'
import type { NewsletterSectionData } from '@/core/newsletters/types'

// This site's own newsletter sections (the newsletters module, which Scalir does not use). The
// core reads both exports: the blocks for the Newsletters collection, and drawNewsletterSection
// to draw them in the email (src/core/newsletters/render.ts). None here.

export const newsletterSections: Block[] = []

/** This site's sections in the email; null for one it doesn't know. */
export async function drawNewsletterSection(
  _section: NewsletterSectionData,
  _ctx: NewsletterContext,
): Promise<string | null> {
  return null
}
