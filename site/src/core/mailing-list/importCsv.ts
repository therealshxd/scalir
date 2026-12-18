import type { Endpoint } from 'payload'

import { site } from '@/site.config'

import { isFullAdmin } from '../access'
import { SKIP_RESEND } from '../newsletters/constants'
import { getNewsletterConfig, importContacts } from '../newsletters/resend'
import { parseCsvLines } from './csv'
import { planImport, readSpreadsheet } from './importRows'

const MAX_BYTES = 2 * 1024 * 1024
const MAX_ROWS = 5000
const SAVE_AT_ONCE = 8

/**
 * POST /api/subscribers/import (form data: file, mode "check" or "import", confirmed "yes"): a
 * mailing list spreadsheet saved as CSV (./ImportPanel.tsx). "check" says what it would do and
 * changes nothing; "import" does it, then copies everyone in the file to Resend in one contact
 * import (with the newsletters module on). New subscribed people need the admin's confirmation that
 * they agreed, saved on each as their consent record. Admins only.
 */
export const importCsv: Endpoint = {
  path: '/import',
  method: 'post',
  handler: async (req) => {
    if (!isFullAdmin(req.user)) return Response.json({ message: 'Please log in.' }, { status: 401 })
    const form = await req.formData?.().catch(() => null)
    const file = form?.get('file')
    if (!(file instanceof File) || !file.size) {
      return Response.json({ message: 'Choose a CSV file.' }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return Response.json(
        { message: 'That file is over 2 MB: split it into smaller files.' },
        { status: 400 },
      )
    }
    const table = parseCsvLines(await file.text())
    const sheet = readSpreadsheet(
      table.map((row) => row.cells),
      table.map((row) => row.line),
    )
    if (sheet.missing.length) {
      return Response.json(
        {
          message: `The first row needs a column called ${sheet.missing.join(' and ')}. Save the spreadsheet as CSV with its headings: First Name, Last Name, Email, Mobile Number, Status.`,
        },
        { status: 400 },
      )
    }
    if (sheet.rows.length > MAX_ROWS) {
      return Response.json(
        { message: `That’s over ${MAX_ROWS} people: split it into smaller files.` },
        { status: 400 },
      )
    }

    // Everyone on the list, matched without regard to case: a subscriber saved before emails were
    // kept lowercase is still the same person
    const wanted = new Set(sheet.rows.map((r) => r.email))
    const { docs: everyone } = await req.payload.find({
      collection: 'subscribers',
      depth: 0,
      overrideAccess: true,
      pagination: false,
      select: { email: true, firstName: true, lastName: true, mobile: true, unsubscribed: true },
    })
    const existing = everyone.filter((s) => wanted.has(s.email.toLowerCase()))
    const plan = planImport(sheet.rows, existing)
    const report = { notes: sheet.notes, refused: sheet.refused, summary: plan.summary }

    if (form?.get('mode') !== 'import') return Response.json({ ok: true, ...report })
    if (plan.summary.newSubscribed && form.get('confirmed') !== 'yes') {
      return Response.json(
        { message: `Tick that everyone marked Subscribed agreed to hear from ${site.name}.` },
        { status: 400 },
      )
    }

    // Each new person's record of where they came from: the file, when, and who confirmed
    const now = new Date().toISOString()
    const who = req.user?.email ?? 'an admin'
    const name = file.name.slice(0, 120)
    const consent = (unsubscribed: boolean) =>
      unsubscribed
        ? `Imported as unsubscribed from "${name}" by ${who} on ${now.slice(0, 10)}.`
        : `Imported from "${name}" by ${who} on ${now.slice(0, 10)}, who confirmed everyone marked Subscribed agreed to hear from ${site.name}.`
    let saved = 0
    const failed: { line: number; reason: string }[] = []
    const save = async (change: (typeof plan.changes)[number]) => {
      if (change.kind === 'same') return
      const { row } = change
      try {
        if (change.kind === 'new') {
          await req.payload.create({
            collection: 'subscribers',
            context: { [SKIP_RESEND]: true },
            data: {
              consentText: consent(row.unsubscribed),
              consentedAt: row.unsubscribed ? null : now,
              email: row.email,
              firstName: row.firstName || null,
              lastName: row.lastName || null,
              mobile: row.mobile,
              source: 'import',
              unsubscribed: row.unsubscribed,
              unsubscribedAt: row.unsubscribed ? now : null,
            },
            overrideAccess: true,
          })
        } else {
          await req.payload.update({
            collection: 'subscribers',
            context: { [SKIP_RESEND]: true },
            data: change.data,
            id: change.id,
            overrideAccess: true,
          })
        }
        saved++
      } catch (err) {
        failed.push({ line: row.line, reason: (err as Error).message.slice(0, 200) })
      }
    }
    // A few at a time, so a long list is done before the browser gives up waiting
    for (let i = 0; i < plan.changes.length; i += SAVE_AT_ONCE) {
      await Promise.all(plan.changes.slice(i, i + SAVE_AT_ONCE).map(save))
    }

    // Everyone in the file, as they now are on the site, to Resend in one go
    let resend: string | undefined
    const config = await getNewsletterConfig()
    if (config) {
      const failedLines = new Set(failed.map((f) => f.line))
      const known = new Map(existing.map((e) => [e.email.toLowerCase(), e]))
      try {
        await importContacts(
          config,
          plan.changes
            .filter((c) => !failedLines.has(c.row.line))
            .map(({ row }) => ({
              email: row.email,
              firstName: known.get(row.email)?.firstName || row.firstName,
              lastName: known.get(row.email)?.lastName || row.lastName,
              unsubscribed: row.unsubscribed || Boolean(known.get(row.email)?.unsubscribed),
            })),
        )
        resend = `Sent to Resend’s "${config.segmentName}" segment, which takes a minute or two to update.`
      } catch (err) {
        req.payload.logger.error({ err, msg: 'Resend contact import failed' })
        resend = `Saved here, but Resend refused the import (${(err as Error).message}). Try "Copy everyone to Resend" later.`
      }
    }
    return Response.json({ failed, ok: true, resend, saved, ...report })
  },
}
