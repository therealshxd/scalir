import { isCountryCode, isSession, lookupKey } from '@/core/maps/lookup'
import { suggestAddresses } from '@/core/maps/places'
import { site } from '@/site.config'

// POST /next/address/suggest { input, country, session }: addresses matching what's been typed,
// from Google's Places API through this server, so the key stays here (the maps module)
export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const input = typeof body?.input === 'string' ? body.input.trim().slice(0, 100) : ''
  if (input.length < 3 || !isCountryCode(body?.country) || !isSession(body?.session)) {
    return Response.json({ error: 'bad' }, { status: 400 })
  }
  const lookup = await lookupKey(request)
  if ('refuse' in lookup) return lookup.refuse
  const suggestions = await suggestAddresses(lookup.key, {
    country: body.country,
    input,
    language: site.locale,
    session: body.session,
  })
  if (!suggestions) return Response.json({ error: 'failed' }, { status: 502 })
  return Response.json({ suggestions }, { headers: { 'Cache-Control': 'no-store' } })
}
