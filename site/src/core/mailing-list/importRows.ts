import { site } from '@/site.config'

import { checkPhone } from '../addresses/phone'
import { EMAIL } from '../forms/fields'

// Reading a mailing list spreadsheet (saved as CSV) for Subscribers → Import, and working out
// what it would change. No database here: ./importCsv.ts does that.

export type ImportRow = {
  line: number
  email: string
  firstName: string
  lastName: string
  mobile: string | null
  unsubscribed: boolean
}
export type Refused = { line: number; reason: string }

// Header names as people write them, reduced to letters
const columns = {
  email: ['email', 'emailaddress'],
  firstName: ['firstname', 'forename', 'givenname'],
  lastName: ['lastname', 'surname', 'familyname'],
  mobile: ['mobilenumber', 'mobile', 'phone', 'phonenumber', 'mobilephone'],
  status: ['status', 'subscriptionstatus'],
} as const

const simple = (header: string) => header.toLowerCase().replace(/[^a-z]/g, '')

/**
 * The people in the spreadsheet's rows (the first row names the columns: First Name, Last Name,
 * Email, Mobile Number and Status, in any order and case), and the rows that can't be used, with
 * why. A wrong mobile number keeps the person and leaves the number out, with a note.
 */
export function readSpreadsheet(table: string[][], lines?: number[]) {
  const [header = [], ...body] = table
  const at = Object.fromEntries(
    Object.entries(columns).map(([key, names]) => [
      key,
      header.findIndex((h) => (names as readonly string[]).includes(simple(h))),
    ]),
  ) as Record<keyof typeof columns, number>
  const missing = (['email', 'status'] as const).filter((key) => at[key] < 0)
  if (missing.length) {
    return {
      missing: missing.map((key) => (key === 'email' ? 'Email' : 'Status')),
      notes: [] as Refused[],
      refused: [] as Refused[],
      rows: [] as ImportRow[],
    }
  }
  const cell = (row: string[], key: keyof typeof columns) =>
    at[key] < 0 ? '' : (row[at[key]] ?? '').trim()
  const rows: ImportRow[] = []
  const refused: Refused[] = []
  const notes: Refused[] = []
  const seen = new Map<string, number>()
  body.forEach((row, i) => {
    // The spreadsheet's own line, when the reader knows it (blank lines and multi-line cells)
    const line = lines?.[i + 1] ?? i + 2
    const email = cell(row, 'email').toLowerCase()
    const status = simple(cell(row, 'status'))
    if (!EMAIL.test(email) || email.length > 254) {
      return refused.push({
        line,
        reason: email ? `"${email}" isn’t an email address` : 'No email address',
      })
    }
    if (status !== 'subscribed' && status !== 'unsubscribed') {
      return refused.push({ line, reason: 'Status must be Subscribed or Unsubscribed' })
    }
    if (seen.has(email))
      return refused.push({ line, reason: `The same email as row ${seen.get(email)}` })
    seen.set(email, line)
    const typed = cell(row, 'mobile')
    const mobile = typed ? checkPhone(typed, site.country, site.country) : null
    if (typed && !mobile)
      notes.push({ line, reason: `"${typed}" isn’t a phone number, so it’s left out` })
    rows.push({
      email,
      firstName: cell(row, 'firstName').slice(0, 60),
      lastName: cell(row, 'lastName').slice(0, 60),
      line,
      mobile,
      unsubscribed: status === 'unsubscribed',
    })
  })
  return { missing: [] as string[], notes, refused, rows }
}

export type Existing = {
  id: number
  email: string
  firstName?: string | null
  lastName?: string | null
  mobile?: string | null
  unsubscribed?: boolean | null
}

export type Change =
  | { kind: 'new'; row: ImportRow }
  | { kind: 'update'; row: ImportRow; id: number; data: Partial<Existing> }
  | { kind: 'same'; row: ImportRow }

/**
 * What the import does to each person. New people are added as the file says. People already on
 * the list get names and a mobile only where they have none, and are unsubscribed if the file says
 * so; someone who has unsubscribed is never subscribed again by a spreadsheet.
 */
export function planImport(rows: ImportRow[], existing: Existing[]) {
  const byEmail = new Map(existing.map((e) => [e.email.toLowerCase(), e]))
  const changes: Change[] = rows.map((row) => {
    const known = byEmail.get(row.email)
    if (!known) return { kind: 'new', row }
    const data: Partial<Existing> = {}
    if (!known.firstName && row.firstName) data.firstName = row.firstName
    if (!known.lastName && row.lastName) data.lastName = row.lastName
    if (!known.mobile && row.mobile) data.mobile = row.mobile
    if (row.unsubscribed && !known.unsubscribed) data.unsubscribed = true
    return Object.keys(data).length
      ? { data, id: known.id, kind: 'update', row }
      : { kind: 'same', row }
  })
  const count = (test: (c: Change) => boolean) => changes.filter(test).length
  const keptUnsubscribed = (c: Change) =>
    !c.row.unsubscribed && Boolean(byEmail.get(c.row.email)?.unsubscribed)
  return {
    changes,
    summary: {
      keptUnsubscribed: count(keptUnsubscribed),
      newSubscribed: count((c) => c.kind === 'new' && !c.row.unsubscribed),
      newUnsubscribed: count((c) => c.kind === 'new' && c.row.unsubscribed),
      unchanged: count((c) => c.kind === 'same' && !keptUnsubscribed(c)),
      unsubscribing: count((c) => c.kind === 'update' && c.data.unsubscribed === true),
      updated: count((c) => c.kind === 'update'),
    },
  }
}
