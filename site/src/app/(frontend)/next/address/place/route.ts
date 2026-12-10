import { isSession, lookupKey } from '@/core/maps/lookup'
import { findAddress } from '@/core/maps/places'
import { site } from '@/site.config'

// POST /next/address/place { id, session }: the address picked, as address lines (the maps module)
export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const id = typeof body?.id === 'string' && /^[\w-]{10,300}$/.test(body.id) ? body.id : null
  if (!id || !isSession(body?.session)) return Response.json({ error: 'bad' }, { status: 400 })
  const lookup = await lookupKey(request)
  if ('refuse' in lookup) return lookup.refuse
  const address = await findAddress(lookup.key, { id, language: site.locale, session: body.session })
  if (!address) return Response.json({ error: 'failed' }, { status: 502 })
  return Response.json({ address }, { headers: { 'Cache-Control': 'no-store' } })
}
