// No imports: the Payload config reads this (through src/core.content.ts).

/** A gallery's page. */
export const galleryPath = (gallery: { slug?: string | null }) =>
  gallery.slug ? `/gallery/${gallery.slug}` : null
