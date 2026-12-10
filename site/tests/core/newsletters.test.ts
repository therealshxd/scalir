// @vitest-environment node
import { createHmac } from 'crypto'
import { describe, expect, it } from 'vitest'

import { emailDivider, renderEmail } from '@/core/email/template'
import { parseCsv, parseCsvLines } from '@/core/mailing-list/csv'
import { planImport, readSpreadsheet } from '@/core/mailing-list/importRows'
import { isModuleOn } from '@/core/modules'
import { cleanName, mayTouch, verifyWebhook } from '@/core/newsletters/resend'
import { DEFAULT_SEGMENT } from '@/core/newsletters/segment'
import { site } from '@/site.config'

describe('reading CSV', () => {
  it('handles quotes, commas and line breaks in cells, CRLF, a byte order mark and blank lines', () => {
    const text = '﻿First Name,Email\r\n"Smith, Jo",jo@example.com\r\n\r\n"Line\none","say ""hi"""\n'
    expect(parseCsv(text)).toEqual([
      ['First Name', 'Email'],
      ['Smith, Jo', 'jo@example.com'],
      ['Line\none', 'say "hi"'],
    ])
  })
})

const sheet = (rows: string[][]) =>
  readSpreadsheet([['First Name', 'Last Name', 'Email', 'Mobile Number', 'Status'], ...rows])

describe('a mailing list spreadsheet', () => {
  it('reads people, tidying emails and mobiles, whatever the headings’ case and order', () => {
    const read = readSpreadsheet([
      ['STATUS', 'email address', 'mobile', 'first name'],
      ['Subscribed', ' Jo@Example.com ', '07912 345678', 'Jo'],
    ])
    expect(read.rows).toEqual([
      {
        email: 'jo@example.com',
        firstName: 'Jo',
        lastName: '',
        line: 2,
        mobile: '+447912345678',
        unsubscribed: false,
      },
    ])
  })

  it('says which rows it leaves out and why, and keeps a person with a wrong mobile', () => {
    const read = sheet([
      ['A', 'B', 'not-an-email', '', 'Subscribed'],
      ['C', 'D', 'c@example.com', '', 'maybe'],
      ['E', 'F', 'e@example.com', '123', 'unsubscribed'],
      ['G', 'H', 'E@example.com', '', 'Subscribed'],
    ])
    expect(read.refused.map((r) => r.line)).toEqual([2, 3, 5])
    expect(read.refused[2].reason).toContain('row 4')
    expect(read.rows).toHaveLength(1)
    expect(read.rows[0]).toMatchObject({ mobile: null, unsubscribed: true })
    expect(read.notes[0].line).toBe(4)
  })

  it('needs an Email and a Status column', () => {
    expect(readSpreadsheet([['Name', 'Phone']]).missing).toEqual(['Email', 'Status'])
  })
})

describe('what an import changes', () => {
  const rows = sheet([
    ['New', 'Person', 'new@example.com', '', 'Subscribed'],
    ['Gone', '', 'gone@example.com', '', 'Unsubscribed'],
    ['Known', 'Surname', 'known@example.com', '07912 345678', 'Subscribed'],
    ['', '', 'left@example.com', '', 'Subscribed'],
    ['', '', 'leaving@example.com', '', 'Unsubscribed'],
  ]).rows
  const plan = planImport(rows, [
    { email: 'known@example.com', firstName: 'Kept', id: 1, lastName: null, unsubscribed: false },
    { email: 'left@example.com', id: 2, unsubscribed: true },
    { email: 'leaving@example.com', id: 3, unsubscribed: false },
  ])

  it('adds new people as the file says, and fills only missing details for known ones', () => {
    expect(plan.summary).toMatchObject({ newSubscribed: 1, newUnsubscribed: 1, unsubscribing: 1 })
    const known = plan.changes.find((c) => c.row.email === 'known@example.com')
    expect(known).toMatchObject({
      data: { lastName: 'Surname', mobile: '+447912345678' },
      kind: 'update',
    })
  })

  it('never subscribes someone who unsubscribed', () => {
    expect(plan.summary.keptUnsubscribed).toBe(1)
    expect(plan.changes.find((c) => c.row.email === 'left@example.com')?.kind).toBe('same')
  })
})

describe('Resend webhooks', () => {
  const secret = `whsec_${Buffer.from('test secret key').toString('base64')}`
  const sign = (id: string, timestamp: string, body: string) =>
    `v1,${createHmac('sha256', Buffer.from('test secret key')).update(`${id}.${timestamp}.${body}`).digest('base64')}`
  const now = Date.now()
  const timestamp = String(Math.floor(now / 1000))
  const body = '{"type":"contact.updated"}'

  it('accept a signed request and refuse a changed, unsigned or old one', () => {
    const signature = `v1,bad ${sign('msg_1', timestamp, body)}`
    expect(verifyWebhook(secret, body, { id: 'msg_1', signature, timestamp }, now)).toBe(true)
    expect(verifyWebhook(secret, `${body} `, { id: 'msg_1', signature, timestamp }, now)).toBe(
      false,
    )
    expect(verifyWebhook(secret, body, { id: 'msg_1', signature: null, timestamp }, now)).toBe(
      false,
    )
    expect(
      verifyWebhook(secret, body, { id: 'msg_1', signature, timestamp }, now + 10 * 60_000),
    ).toBe(false)
  })
})

describe('import report rows', () => {
  it('match the spreadsheet’s own lines after blank lines and multi-line cells', () => {
    const table = parseCsvLines(
      'Email,Status\n\na@example.com,Subscribed\n"b@example.com",Subscribed\n"x\ny",Subscribed\nnot-email,Subscribed\n',
    )
    const read = readSpreadsheet(
      table.map((r) => r.cells),
      table.map((r) => r.line),
    )
    expect(read.rows.map((r) => r.line)).toEqual([3, 4])
    expect(read.refused.map((r) => r.line)).toEqual([5, 7])
  })
})

describe('names sent to Resend', () => {
  it('lose anything that could be markup or a tag', () => {
    expect(cleanName('<a href="x">Win</a> {{{x}}}  Jo')).toBe('a href=xWin/a x Jo')
    expect(cleanName('Zoë O’Brien-Smith')).toBe('Zoë O’Brien-Smith')
  })
})

describe('the newsletters module', () => {
  it('stays off until switched on, and names its segment after the site', () => {
    expect(isModuleOn({}, 'newsletters')).toBe(false)
    expect(DEFAULT_SEGMENT).toMatch(/^[a-z0-9-]+-newsletter$/)
  })

  it('on staging, only ever touches contacts on the test domain', () => {
    const config = {
      apiKey: 'k',
      from: null,
      replyTo: null,
      segmentName: 's',
      stagingDomain: 'example.test',
      webhookSecret: null,
    }
    expect(mayTouch(config, 'someone@example.test')).toBe(true)
    expect(mayTouch(config, 'real.person@gmail.com')).toBe(false)
    expect(mayTouch({ ...config, stagingDomain: null }, 'real.person@gmail.com')).toBe(true)
  })
})

describe('the email design for newsletters', () => {
  const design = {
    colours: {
      accent: '#ff0000',
      background: '#000000',
      button: '#ff0000',
      buttonText: '#ffffff',
      heading: '#ffffff',
      muted: '#999999',
      panel: '#111111',
      text: '#eeeeee',
    },
  }
  it('draws a divider and a footer note, and stacks columns on phones', () => {
    expect(emailDivider(design as never)).toContain('em-divider')
    const html = renderEmail(
      {
        ...design,
        footerAlign: 'left',
        footerText: '© {year}',
        headerAlign: 'left',
        logoWidth: 160,
        siteUrl: 'https://example.com',
        socials: [],
        title: site.name,
      },
      { footerNote: 'Why you’re getting <this>', html: '<p>Hi</p>' },
    )
    expect(html).toContain('Why you’re getting &lt;this&gt;')
    expect(html).toContain('.em-col')
  })
})
