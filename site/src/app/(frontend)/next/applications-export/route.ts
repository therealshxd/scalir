import configPromise from '@payload-config'
import { type CollectionSlug, getPayload } from 'payload'

import { site } from '@/site.config'
import { isFullAdmin } from '@/core/access'
import type { ApplicationDoc } from '@/core/careers/types'
import { hasModule } from '@/core/modules'
import { getServerSideURL } from '@/core/url'

const progress: Record<string, string> = {
  new: 'New',
  reviewed: 'Reviewed',
  interview: 'Interview',
  offered: 'Offered',
  hired: 'Hired',
  rejected: 'Not progressed',
}

/** One CSV cell: quoted, and never starting a spreadsheet formula. */
const cell = (value: unknown) => {
  let s = value === null || value === undefined ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

// GET /next/applications-export: every application as a CSV file, for logged-in editors only (the
// "Download CSV" button on Careers → Applications). Only on a site with the careers module.
export async function GET(request: Request): Promise<Response> {
  if (!hasModule('careers')) return new Response('Not found', { status: 404 })
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: request.headers })
  if (!isFullAdmin(user)) return new Response('Please log in to the admin first.', { status: 401 })

  const { docs } = await payload.find({
    collection: 'applications' as CollectionSlug,
    depth: 1,
    limit: 0,
    pagination: false,
    sort: '-createdAt',
    overrideAccess: false,
    user,
  })

  const siteUrl = getServerSideURL()
  const header = [
    'Received',
    'Name',
    'Email',
    'Phone',
    'Role',
    'Job page',
    site.careers?.qualification?.numberLabel || 'Registration number',
    'Right to work confirmed',
    'Privacy consent',
    'Progress',
    'CV',
    'About them',
    'Internal notes',
    'Admin link',
  ]
  const rows = (docs as unknown as ApplicationDoc[]).map((a) => {
    const job = typeof a.job === 'object' ? a.job : null
    const cv = typeof a.cv === 'object' ? a.cv : null
    return [
      new Date(a.createdAt).toLocaleString(site.locale, { timeZone: site.timeZone }),
      a.name,
      a.email,
      a.phone,
      a.roleTitle,
      job?.slug ? `${siteUrl}/careers/${job.slug}` : '',
      a.registrationNumber,
      a.rightToWork ? 'Yes' : 'No',
      a.privacyConsent ? 'Yes' : 'No',
      progress[a.reviewStatus || 'new'],
      cv?.url ? siteUrl + cv.url : '',
      a.message,
      a.notes,
      `${siteUrl}/admin/collections/applications/${a.id}`,
    ]
  })

  const csv = [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const date = new Date().toISOString().slice(0, 10)
  // The BOM makes Excel read the file as UTF-8
  return new Response('﻿' + csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="applications-${date}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
