// Addresses for Google Maps, with no server code: the Map section's config and the browser use them.

/** Google Maps' own page for a place: needs no key, sets no cookies on this site. */
export const mapsLink = (place: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`

/** The Maps Embed API's address for a place. */
export const mapEmbedUrl = (key: string, place: string, zoom: number, language = 'en-GB') =>
  `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(key)}&q=${encodeURIComponent(place)}&zoom=${zoom}&language=${encodeURIComponent(language)}`

/**
 * What Google Maps searches for, from a name and address lines (a textarea's line breaks become
 * commas). A name and town alone can find the wrong place, so with no address there's no map.
 */
export const placeOf = (
  name: string | null | undefined,
  address: string | null | undefined,
  ...more: (string | null | undefined)[]
) => {
  const lines = address?.trim()
  if (!lines) return ''
  return [name, lines.replace(/\s*\n\s*/g, ', '), ...more]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ')
}
