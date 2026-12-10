// Google's Places API (New), asked by this server with the address lookup key (./maps.ts reads
// it): address suggestions as someone types, then the one they pick as address lines.

export type AddressSuggestion = { id: string; main: string; secondary: string }
export type FoundAddress = {
  country: string
  line1: string
  line2: string
  postcode: string
  town: string
}

// PLACES_API_URL points it at a stand-in for local tests (.env.example)
const PLACES = process.env.PLACES_API_URL || 'https://places.googleapis.com/v1'

/**
 * Up to five addresses matching what's been typed, in one country. `session` groups a person's
 * lookups and the address they pick into one billed session (Google's session tokens).
 */
export async function suggestAddresses(
  key: string,
  {
    input,
    country,
    session,
    language = 'en-GB',
  }: { input: string; country: string; session: string; language?: string },
): Promise<AddressSuggestion[] | null> {
  const res = await fetch(`${PLACES}/places:autocomplete`, {
    body: JSON.stringify({
      // Addresses with a number or building, and postcodes (often typed first in the UK); not bare
      // streets, which would lose the house number
      includedPrimaryTypes: ['street_address', 'premise', 'subpremise', 'postal_code'],
      includedRegionCodes: [country.toLowerCase()],
      input,
      languageCode: language,
      regionCode: country.toLowerCase(),
      sessionToken: session,
    }),
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask':
        'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat',
    },
    method: 'POST',
    signal: AbortSignal.timeout(5_000),
  }).catch(() => null)
  if (!res?.ok) return null
  const data = (await res.json().catch(() => null)) as {
    suggestions?: {
      placePrediction?: {
        placeId?: string
        structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } }
      }
    }[]
  } | null
  return (data?.suggestions ?? []).flatMap(({ placePrediction: p }) =>
    p?.placeId && p.structuredFormat?.mainText?.text
      ? [
          {
            id: p.placeId,
            main: p.structuredFormat.mainText.text,
            secondary: p.structuredFormat.secondaryText?.text ?? '',
          },
        ]
      : [],
  )
}

type Component = { longText?: string; shortText?: string; types?: string[] }

/**
 * Google's address parts as the site's address lines. A named building (with any flat) goes on line
 * 1 with the street on line 2; otherwise the street is line 1 and line 2 is the flat, or the
 * district when it isn't the town.
 */
export function toAddress(components: Component[]): FoundAddress {
  const part = (type: string, short = false) => {
    const c = components.find((x) => x.types?.includes(type))
    return (short ? c?.shortText : c?.longText) ?? ''
  }
  const street = [part('street_number'), part('route')].filter(Boolean).join(' ')
  // A flat in a named building leads with both; a flat alone goes after the street (123 Main St,
  // Apt 4B), as most countries write it
  const building = part('premise')
    ? [part('subpremise'), part('premise')].filter(Boolean).join(', ')
    : ''
  const flat = building ? '' : part('subpremise')
  const town = part('postal_town') || part('locality') || part('administrative_area_level_2')
  const district = [part('dependent_locality'), part('sublocality'), part('neighborhood')].find(
    (d) => d && d !== town,
  )
  return {
    country: part('country', true),
    line1: building || street,
    line2: (building ? street : flat || district) ?? '',
    postcode: part('postal_code'),
    town,
  }
}

/** The address they picked, which ends the lookup's billed session. */
export async function findAddress(
  key: string,
  { id, session, language = 'en-GB' }: { id: string; session: string; language?: string },
): Promise<FoundAddress | null> {
  const res = await fetch(
    `${PLACES}/places/${encodeURIComponent(id)}?languageCode=${encodeURIComponent(language)}&sessionToken=${encodeURIComponent(session)}`,
    {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'addressComponents' },
      signal: AbortSignal.timeout(5_000),
    },
  ).catch(() => null)
  if (!res?.ok) return null
  const data = (await res.json().catch(() => null)) as { addressComponents?: Component[] } | null
  return data?.addressComponents ? toAddress(data.addressComponents) : null
}
