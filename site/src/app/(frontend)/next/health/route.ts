import configPromise from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

// Liveness and database check for Docker's HEALTHCHECK and Dokploy. Reveals nothing beyond up or down.
export async function GET(): Promise<Response> {
  try {
    const payload = await getPayload({ config: configPromise })
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (payload.db as any).drizzle.execute(sql`select 1`)
    return Response.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return Response.json(
      { status: 'error' },
      { headers: { 'Cache-Control': 'no-store' }, status: 503 },
    )
  }
}

export const dynamic = 'force-dynamic'
