import type { Endpoint } from 'payload'

import { site } from '@/site.config'

import { isFullAdmin } from '../access'
import { toCsv } from './csv'
import { unsubscribeUrl } from './unsubscribe'

const attach = site.mailingList.attach
const slug = site.domain.replace(/\..*$/, '') || 'site'

/**
 * GET /api/subscribers/export.csv: the mailing list as a CSV file for admins, ready to import
 * into a sending tool. Only people still subscribed, unless `?all=1`. Each row carries its
 * unsubscribe link, so emails sent from elsewhere can still use the site's unsubscribe page.
 */
export const exportCsv: Endpoint = {
  path: '/export.csv',
  method: 'get',
  handler: async (req) => {
    if (!isFullAdmin(req.user))
      return Response.json({ message: 'Log in to export subscribers' }, { status: 401 })

    const all = req.searchParams.get('all') === '1'
    const { docs } = await req.payload.find({
      collection: 'subscribers',
      depth: 1,
      overrideAccess: false,
      pagination: false,
      req,
      sort: 'createdAt',
      where: all ? {} : { unsubscribed: { not_equals: true } },
    })

    const titles = (value: unknown) =>
      (Array.isArray(value) ? value : [])
        .map((item) =>
          item && typeof item === 'object' ? (item.title ?? item.name ?? item.id) : item,
        )
        .join('; ')

    const rows = docs.map((s) => [
      s.email,
      s.firstName,
      s.lastName,
      s.mobile,
      s.source,
      ...(attach ? [titles((s as unknown as Record<string, unknown>)[attach.field])] : []),
      s.consentText,
      s.consentedAt,
      s.unsubscribed ? 'yes' : 'no',
      s.unsubscribedAt,
      s.createdAt,
      unsubscribeUrl(s.id),
    ])
    const csv = toCsv([
      [
        'Email',
        'First name',
        'Last name',
        'Mobile number',
        'Source',
        ...(attach ? [attach.label] : []),
        'Consent wording',
        'Consented at',
        'Unsubscribed',
        'Unsubscribed at',
        'Signed up at',
        'Unsubscribe link',
      ],
      ...rows,
    ])

    const day = new Date().toISOString().slice(0, 10)
    return new Response(`﻿${csv}\r\n`, {
      headers: {
        'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="${slug}-subscribers${all ? '-all' : ''}-${day}.csv"`,
        'Content-Type': 'text/csv; charset=utf-8',
      },
    })
  },
}
