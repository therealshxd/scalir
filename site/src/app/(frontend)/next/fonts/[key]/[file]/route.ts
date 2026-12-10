import { fontFile, fontRequest } from '@/core/brand/fetchFont'

// GET /next/fonts/{family}/{weight or var}.woff2: a Google font a brand uses, from this site
// (src/core/brand/fetchFont.ts). Cached for a year: a file never changes once fetched.
export async function GET(_req: Request, { params }: { params: Promise<{ key: string; file: string }> }) {
  const { key, file } = await params
  const wanted = fontRequest(key, file)
  if (!wanted) return new Response('Not found', { status: 404 })
  const bytes = await fontFile(wanted.font, wanted.weight).catch(() => null)
  if (!bytes) return new Response('Not available', { status: 502, headers: { 'Cache-Control': 'no-store' } })
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Cache-Control': 'public, max-age=31536000, immutable',
      'Content-Type': 'font/woff2',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

export const dynamic = 'force-dynamic'
