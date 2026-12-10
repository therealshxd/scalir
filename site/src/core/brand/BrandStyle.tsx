import React from 'react'

import { type Brand, brandCss } from './css'

/**
 * The brand's CSS variables as a <style> element, after the site's own stylesheet so its values win
 * (a site with no brand saved draws nothing here and keeps its brand-tokens.css). `selector` scopes
 * it, e.g. to one preview's wrapper (a constant of the site's, never input).
 *
 * Written as raw CSS because React would escape the quotes in the texture's url("…"). Every value
 * is checked in ./css.ts (hex colours, library keys, fixed options), and a `<` could never close
 * the element anyway: it is escaped as CSS.
 */
export function BrandStyle({ brand, selector }: { brand: Brand | null | undefined; selector?: string }) {
  const css = brandCss(brand, selector)
  if (!css) return null
  return <style dangerouslySetInnerHTML={{ __html: css.replaceAll('<', '\\3c ') }} data-brand="" />
}
