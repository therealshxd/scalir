// @vitest-environment node
import { email as payloadEmail } from 'payload/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fillContactTokens } from '@/core/contacts'
import { chooseDelivery, parseFrom } from '@/core/email/adapter'
import { toEmailDesign } from '@/core/email/design'
import { colourHex } from '@/core/email/palette'
import {
  escapeHTML,
  renderEmail,
  sampleEmail,
  textToHtml,
  titleColour,
} from '@/core/email/template'
import { EMAIL, fillContactEmail, readFormFields, type FormWording } from '@/core/forms/fields'
import { senderOf } from '@/core/forms/sender'
import { toCsv } from '@/core/mailing-list/csv'
import {
  isValidUnsubscribe,
  unsubscribeToken,
  unsubscribeUrl,
} from '@/core/mailing-list/unsubscribe'
import { createRateLimit } from '@/core/spam/rateLimit'
import type { Form } from '@/payload-types'
import { site } from '@/site.config'

// The site's own default colours, as the email draws them
const hex = (role: Parameters<typeof colourHex>[1]) => colourHex(null, role)
const otherColour = Object.keys(site.email.palette).find(
  (name) => colourHex(name, 'button') !== hex('button'),
)!

const wording = {
  required: 'Please fill this in',
  email: 'Please enter a valid email address',
  url: 'Please enter a full link, starting with https://',
  phone: 'Please enter a valid phone number',
  noLinks: 'Please leave links out of this field',
  consent: 'Please tick the box so we can email you',
  select: 'Select',
  spam: "We couldn't verify you're human. Please try again.",
  tooMany: 'Too many tries. Please wait a few minutes and try again.',
  general: 'Something went wrong. Please try again, or email us at {email}.',
} as FormWording

// A booking form, cut down
const fields = [
  { blockType: 'text', name: 'name', label: 'Name', required: true },
  { blockType: 'email', name: 'email', label: 'Email', required: true },
  { blockType: 'text', name: 'mixUrl', label: 'Link to a mix', required: true },
  {
    blockType: 'select',
    name: 'type',
    label: 'Type of booking',
    options: [{ label: 'DJ set', value: 'DJ set' }],
  },
  { blockType: 'textarea', name: 'else', label: 'Anything else' },
  { blockType: 'message', message: null },
] as Form['fields']

const read = (data: Record<string, string>) =>
  readFormFields(fields, (name) => data[name] ?? null, wording)

describe('form fields', () => {
  it('accepts a good send and keeps only the answers given', () => {
    const result = read({
      email: 'dj@example.com',
      mixUrl: 'https://soundcloud.com/someone/mix',
      name: '  Sam  ',
      type: 'DJ set',
    })
    expect(result.errors).toEqual({})
    expect(result.submissionData).toEqual([
      { field: 'name', value: 'Sam' },
      { field: 'email', value: 'dj@example.com' },
      { field: 'mixUrl', value: 'https://soundcloud.com/someone/mix' },
      { field: 'type', value: 'DJ set' },
    ])
  })

  it('reports each problem with the Site settings wording', () => {
    const { errors } = read({ email: 'not-an-email', mixUrl: 'soundcloud.com/x', type: 'Rave' })
    expect(errors).toEqual({
      email: wording.email,
      mixUrl: wording.url,
      name: wording.required,
      type: wording.required,
    })
  })

  it('ignores anything that is not on the form', () => {
    const { submissionData } = read({
      email: 'a@b.co',
      extra: 'spam',
      mixUrl: 'https://a.b',
      name: 'A',
    })
    expect(submissionData.map((d) => d.field)).not.toContain('extra')
  })

  it('takes several answers where several can be chosen, and only the listed ones', () => {
    const enquiry = [
      {
        blockType: 'selectMany',
        name: 'services',
        label: 'Services',
        options: [
          { label: 'Web design', value: 'Web design' },
          { label: 'SEO', value: 'SEO' },
          { label: 'Branding, logos', value: 'Branding, logos' },
        ],
      },
      { blockType: 'selectMany', name: 'days', label: 'Days', required: true, options: [] },
    ] as unknown as Form['fields']
    const send = (data: Record<string, string[]>) =>
      readFormFields(
        enquiry,
        (name) => data[name]?.[0] ?? null,
        wording,
        (name) => data[name] ?? [],
      )

    const good = send({ days: [], services: ['SEO', 'Branding, logos', 'SEO', ' '] })
    expect(good.submissionData).toEqual([{ field: 'services', value: 'SEO, Branding, logos' }])
    // Refilled as they were ticked, an option with a comma in it still one answer
    expect(good.values.services.split('\n')).toEqual(['SEO', 'Branding, logos'])
    expect(good.errors).toEqual({ days: wording.required })

    const bad = send({ services: ['SEO', 'Free money'] })
    expect(bad.errors.services).toBe(wording.required)
    expect(bad.submissionData).toEqual([])

    // None chosen is no answer at all, and fine when the field is optional
    expect(send({ services: [] }).errors.services).toBeUndefined()
  })

  it('accepts an option typed in the admin with a stray space', () => {
    const form = [
      {
        blockType: 'select',
        name: 'budget',
        label: 'Budget',
        options: [{ label: 'Low', value: 'Low ' }],
      },
      {
        blockType: 'selectMany',
        name: 'services',
        label: 'Services',
        options: [{ label: 'Branding', value: ' Branding' }],
      },
    ] as unknown as Form['fields']
    const data: Record<string, string[]> = { budget: ['Low '], services: [' Branding'] }
    const read = readFormFields(
      form,
      (name) => data[name]?.[0] ?? null,
      wording,
      (name) => data[name] ?? [],
    )
    expect(read.errors).toEqual({})
  })

  it('caps long answers', () => {
    expect(read({ else: 'x'.repeat(5001) }).errors.else).toBe(wording.required)
  })

  it('checks phone numbers and keeps links out of names', () => {
    const enquiry = [
      { blockType: 'text', name: 'name', label: 'Name', required: true },
      { blockType: 'text', name: 'phone', label: 'Phone', required: true },
    ] as Form['fields']
    const check = (data: Record<string, string>) =>
      readFormFields(enquiry, (name) => data[name] ?? null, wording).errors
    expect(check({ name: 'Sam Example', phone: '+44 (0)20 7946 0000' })).toEqual({})
    expect(check({ name: 'Sam Example', phone: 'call me' })).toEqual({ phone: wording.phone })
    expect(check({ name: 'Cheap pills www.spam.example', phone: '020 7946 0000' })).toEqual({
      name: wording.noLinks,
    })
  })

  it('leaves alone fields that only mention a phone, and company names with a domain', () => {
    const enquiry = [
      { blockType: 'text', name: 'companyName', label: 'Company' },
      { blockType: 'text', name: 'bestTimeToPhone', label: 'Best time to call' },
    ] as Form['fields']
    const check = (data: Record<string, string>) =>
      readFormFields(enquiry, (name) => data[name] ?? null, wording).errors
    expect(check({ bestTimeToPhone: 'Mornings', companyName: 'Booking.com Ltd' })).toEqual({})
    expect(check({ companyName: 'Visit https://spam.example' })).toEqual({
      companyName: wording.noLinks,
    })
  })
})

describe('who a submission is from', () => {
  it('is the name typed in, however the field is spelt', () => {
    expect(
      senderOf([
        { field: 'email', value: 'a@b.co' },
        { field: 'name', value: ' Ada Byron ' },
      ]),
    ).toBe('Ada Byron')
    expect(senderOf([{ field: 'full-name', value: 'Ada Byron' }])).toBe('Ada Byron')
    expect(senderOf([{ field: 'fullName', value: 'Ada\nByron' }])).toBe('Ada Byron')
  })

  it('joins a first and last name', () => {
    expect(
      senderOf([
        { field: 'lastName', value: 'Byron' },
        { field: 'firstName', value: 'Ada' },
      ]),
    ).toBe('Ada Byron')
    expect(senderOf([{ field: 'first_name', value: 'Ada' }])).toBe('Ada')
  })

  it('falls back to the email address, then to nothing', () => {
    expect(
      senderOf([
        { field: 'name', value: '  ' },
        { field: 'email', value: 'a@b.co' },
      ]),
    ).toBe('a@b.co')
    expect(senderOf([{ field: 'message', value: 'Hello' }])).toBeNull()
    expect(senderOf(null)).toBeNull()
  })

  it('leaves alone fields that only mention a name, and cuts a long one', () => {
    expect(senderOf([{ field: 'businessName', value: 'Byron Ltd' }])).toBeNull()
    expect(senderOf([{ field: 'name', value: 'x'.repeat(300) }])).toHaveLength(120)
  })
})

describe('contact details in messages', () => {
  it('fills in the contact email', () => {
    expect(fillContactEmail(wording.general, 'hello@site.test')).toBe(
      'Something went wrong. Please try again, or email us at hello@site.test.',
    )
  })

  it('fills in contact card details by label', () => {
    const settings = {
      contacts: [
        { email: 'hello@site.test', label: 'General', phoneDial: '+441', phoneDisplay: '01 1' },
        { email: 'book@site.test', label: 'Bookings', phoneDial: '+442', phoneDisplay: '02 2' },
      ],
    } as never
    expect(
      fillContactTokens(
        '[phone] [email] [phone: bookings] [email: Bookings] [email: Nope]',
        settings,
      ),
    ).toBe('01 1 hello@site.test 02 2 book@site.test ')
  })

  it('leaves off the clause when there is no contact email', () => {
    expect(fillContactEmail(wording.general, null)).toBe('Something went wrong. Please try again.')
  })
})

describe('rate limit', () => {
  it('allows the limit in the window, then blocks until it passes', () => {
    const allow = createRateLimit({ limit: 2, windowMs: 1000 })
    expect(allow('1.2.3.4', 0)).toBe(true)
    expect(allow('1.2.3.4', 10)).toBe(true)
    expect(allow('1.2.3.4', 20)).toBe(false)
    expect(allow('5.6.7.8', 20)).toBe(true)
    expect(allow('1.2.3.4', 1001)).toBe(true)
  })
})

describe('CSV', () => {
  it('quotes where needed and defuses spreadsheet formulas', () => {
    expect(toCsv([['a', 'b, c', 'say "hi"', null, '=HYPERLINK("x")', '-1']])).toBe(
      `a,"b, c","say ""hi""",,"'=HYPERLINK(""x"")",'-1`,
    )
  })
})

describe('unsubscribe links', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('work for the subscriber they were made for only', () => {
    vi.stubEnv('PAYLOAD_SECRET', 'test-secret')
    vi.stubEnv('NEXT_PUBLIC_SERVER_URL', 'https://site.test')
    const token = unsubscribeToken(12)
    expect(unsubscribeUrl(12)).toBe(`https://site.test/unsubscribe?id=12&token=${token}`)
    expect(isValidUnsubscribe('12', token)).toBe(true)
    expect(isValidUnsubscribe('13', token)).toBe(false)
    expect(isValidUnsubscribe('12', token.slice(1))).toBe(false)
    expect(isValidUnsubscribe('12', undefined)).toBe(false)
    expect(isValidUnsubscribe('1 OR 1=1', token)).toBe(false)
  })

  it('stop working if the secret changes', () => {
    vi.stubEnv('PAYLOAD_SECRET', 'one')
    const token = unsubscribeToken(12)
    vi.stubEnv('PAYLOAD_SECRET', 'two')
    expect(isValidUnsubscribe('12', token)).toBe(false)
  })
})

describe('email', () => {
  const design = toEmailDesign(
    { button: otherColour as never, footerText: '© {year} Example Ltd.' },
    {
      siteUrl: 'https://site.test',
      socials: [{ platform: 'instagram', url: 'https://instagram.com/x' }],
    },
  )

  it('reads EMAIL_FROM with or without a name', () => {
    expect(parseFrom('Example <hello@site.test>')).toEqual({
      address: 'hello@site.test',
      name: 'Example',
    })
    expect(parseFrom('hello@site.test')).toEqual({ address: 'hello@site.test', name: undefined })
  })

  it('turns admin text into escaped paragraphs', () => {
    expect(textToHtml('One <b>\nline\n\nTwo')).toBe('<p>One &lt;b&gt;<br>line</p><p>Two</p>')
  })

  it('draws with the email design', () => {
    const html = renderEmail(design, { footer: 'Unsubscribe', html: '<p>Hi</p>' })
    expect(html).toContain('<p>Hi</p>')
    expect(html).toContain(`© ${new Date().getFullYear()} Example Ltd.`)
    expect(html).toContain('>Instagram</a>')
    expect(html).toContain('Unsubscribe')
    // The default title (escaped: a name can have an apostrophe), and no logo unless the site
    // has one of its own for emails (site.email.logo)
    expect(html).toContain(`>${escapeHTML(site.email.title)}</p>`)
    if (site.email.logo) expect(html).toContain(`${site.email.logo}"`)
    else expect(html).not.toContain('<img')
    // Brand colours by name; unknown names fall back to the default
    expect(sampleEmail(design, 'notification')).toContain(
      `background-color:${colourHex(otherColour, 'button')}`,
    )
    expect(
      toEmailDesign({ panel: 'nope' as never }, { siteUrl: '', socials: [] }).colours.panel,
    ).toBe(hex('panel'))
  })

  it('locks every colour against mail apps’ dark mode', () => {
    const html = sampleEmail(design, 'notification')
    // Says it handles dark mode, so Apple Mail and Outlook apps don't re-colour it
    expect(html).toContain('<meta name="color-scheme" content="light dark">')
    // The same colours again in dark mode, and restored after Outlook.com rewrites them
    const dark = html.slice(html.indexOf('@media (prefers-color-scheme: dark)'))
    expect(dark.slice(0, dark.indexOf('</style>'))).toContain(
      `.em-panel { background-color: ${hex('panel')} !important;`,
    )
    expect(html).toContain(`[data-ogsc] .em-text, `)
    expect(html).toContain(`{ color: ${hex('text')} !important; }`)
    expect(html).toContain(`[data-ogsb] .em-button, `)
    expect(html).toContain(`{ background-color: ${colourHex(otherColour, 'button')} !important;`)
    // Backgrounds also as attributes and images, which other apps leave alone
    expect(html).toContain(`bgcolor="${hex('background')}"`)
    expect(html).toContain(`background-image:linear-gradient(${hex('panel')},${hex('panel')})`)
    // Every inline colour sits on an element with an em-* class the rules can find
    const untagged = [
      ...html.matchAll(/<[a-z]+\b[^>]*style="[^"]*(?:^|;|")\s*(?:color|background-color):[^>]*>/g),
    ]
      .map((m) => m[0])
      .filter((tag) => !/class="[^"]*em-/.test(tag))
    expect(untagged).toEqual([])
    // No coloured borders: dark mode re-colours them and nothing can lock them (dividers are rows)
    expect(html).not.toMatch(/border(-top|-bottom|-left|-right)?:\s*\d+px\s+solid/)
  })

  it('draws the title in a colour that reads on the background', () => {
    const colours = {
      ...design.colours,
      background: '#21133a',
      heading: '#0a0a0f',
      panel: '#ffffff',
      text: '#0a0a0f',
    }
    // A dark background round a white panel with dark headings: the title takes the panel's white
    expect(titleColour(colours)).toBe('#ffffff')
    // Headings that already read on the background keep the title in their colour
    expect(titleColour({ ...colours, heading: '#f5f3f8' })).toBe('#f5f3f8')
    const html = renderEmail({ ...design, colours, title: 'Example' }, { html: '<h2>Hello</h2>' })
    expect(html).toMatch(/class="em-title"[^>]*color:#ffffff">Example</)
  })

  it('places the logo, title and footer as aligned', () => {
    const aligned = toEmailDesign(
      {
        footerAlign: 'right',
        headerAlign: 'center',
        logo: { url: '/api/media/file/logo.png' } as never,
        title: 'Example',
      },
      { siteUrl: 'https://site.test', socials: [] },
    )
    const html = renderEmail(aligned, { html: '' })
    expect(html).toContain('<td align="center" style="padding:0 8px 24px;text-align:center">')
    expect(html).toContain('<img src="https://site.test/api/media/file/logo.png" width="160"')
    expect(html).toContain('>Example</p>')
    expect(html).toContain('align="right" style="padding:24px 8px 0;text-align:right;')
    expect(renderEmail({ ...aligned, logoUrl: null, title: '' }, { html: '' })).not.toContain(
      'padding:0 8px 24px',
    )
  })
})

describe('stored secrets', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('encrypt with PAYLOAD_SECRET and read back only with the same secret', async () => {
    const { decryptSecret, encryptSecret, isEncrypted } = await import('@/core/secrets')
    vi.stubEnv('PAYLOAD_SECRET', 'one')
    const stored = encryptSecret('re_live_key_1234')
    expect(isEncrypted(stored)).toBe(true)
    expect(stored).not.toContain('re_live_key_1234')
    expect(decryptSecret(stored)).toBe('re_live_key_1234')
    vi.stubEnv('PAYLOAD_SECRET', 'two')
    expect(decryptSecret(stored)).toBeNull()
  })
})

describe('email delivery', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('uses Resend with the saved key, or the environment key', () => {
    vi.stubEnv('RESEND_API_KEY', '')
    expect(chooseDelivery({ provider: 'resend' } as never)).toBeNull()
    expect(chooseDelivery({ provider: 'resend', resendApiKey: 're_saved' } as never)).toEqual({
      apiKey: 're_saved',
      kind: 'resend',
    })
    vi.stubEnv('RESEND_API_KEY', 're_env')
    expect(chooseDelivery(undefined)).toEqual({ apiKey: 're_env', kind: 'resend' })
  })

  it('uses SMTP with the saved server, or the whole environment set', () => {
    vi.stubEnv('SMTP_HOST', 'smtp.env.test')
    vi.stubEnv('SMTP_PORT', '465')
    vi.stubEnv('SMTP_USER', 'env-user')
    vi.stubEnv('SMTP_PASS', 'env-pass')
    const saved = { host: 'smtp.saved.test', password: 'pw', port: 587, user: 'me@site.test' }
    expect(chooseDelivery({ provider: 'smtp', smtp: saved } as never)).toEqual({
      host: 'smtp.saved.test',
      kind: 'smtp',
      pass: 'pw',
      port: 587,
      user: 'me@site.test',
    })
    expect(chooseDelivery({ provider: 'smtp', smtp: {} } as never)).toEqual({
      host: 'smtp.env.test',
      kind: 'smtp',
      pass: 'env-pass',
      port: 465,
      user: 'env-user',
    })
    vi.stubEnv('SMTP_HOST', '')
    expect(chooseDelivery({ provider: 'smtp', smtp: {} } as never)).toBeNull()
  })
})

describe('EMAIL', () => {
  it('takes real addresses, including an apostrophe, a plus and an ampersand', () => {
    for (const good of ["o'brien@example.com", 'a+b@example.co.uk', 'a&b@example.com']) {
      expect(EMAIL.test(good), good).toBe(true)
    }
  })

  it('refuses what mail software would read as someone else’s address', () => {
    for (const bad of [
      'john,smith@gmail.com',
      'john;smith@gmail.com',
      'a:b@example.com',
      'foo(bar)@example.com',
      '"x"<victim@example.com>',
      'two@example.com@example.com',
      // An escaped separator can't get through to be decoded later
      'a&#44;b@example.com',
    ]) {
      expect(EMAIL.test(bad), bad).toBe(false)
    }
  })

  it('refuses mistakes that would lose the emails after the visitor is told it worked', () => {
    for (const bad of [
      'john@gmail.com.',
      'john@gmail..com',
      'a..b@gmail.com',
      'john.@gmail.com',
      "john@exa'mple.com",
    ]) {
      expect(EMAIL.test(bad), bad).toBe(false)
    }
  })

  it('agrees with Payload, so nothing passes the form and then fails when saved', () => {
    const options = { req: { payload: { config: {} }, t: () => 'invalid' }, siblingData: {} }
    for (const address of [
      'name@example.com',
      "o'brien@example.com",
      'a+b@example.co.uk',
      'a&b@example.com',
      'john,smith@gmail.com',
      'john@gmail.com.',
      'a..b@gmail.com',
      'josé@gmail.com',
      'john.@gmail.com',
    ]) {
      expect(EMAIL.test(address), address).toBe(payloadEmail(address, options as never) === true)
    }
  })
})
