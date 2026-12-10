import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  contactFrom,
  hashedContact,
  track,
  trackCtaClick,
  trackPhoneTap,
  trackView,
  type TrackEvent,
} from '@/core/analytics/track'

const events = vi.hoisted(() => ({
  list: {} as Record<string, object>,
  viewContent: undefined as string[] | undefined,
  ctaLinks: undefined as string[] | undefined,
}))
vi.mock('@/site.config', () => ({
  site: {
    analytics: {
      get events() {
        return events.list
      },
      get viewContent() {
        return events.viewContent
      },
      get ctaLinks() {
        return events.ctaLinks
      },
    },
  },
}))

const listed = {
  phone_click: { label: 'Phone', plural: 'phones', meta: 'Contact', tiktok: 'Contact' },
}

/** A link with an icon inside it, as the buttons have, and the tools that would receive the event. */
const page = (href: string) => {
  document.body.innerHTML = `<a href="${href}"><svg></svg><span>Call</span></a>`
  const tools = {
    umami: vi.fn(),
    gtag: vi.fn(),
    fbq: vi.fn(),
    ttq: vi.fn(),
  }
  window.umami = { track: tools.umami }
  window.gtag = tools.gtag
  window.fbq = tools.fbq
  window.ttq = { track: tools.ttq, page: vi.fn(), identify: vi.fn() }
  return { span: document.querySelector('span')!, svg: document.querySelector('svg')!, tools }
}

afterEach(() => {
  events.list = {}
  events.viewContent = undefined
  events.ctaLinks = undefined
  window.__siteTikTokMatch = undefined
  document.body.innerHTML = ''
  window.history.replaceState(null, '', '/')
})

/** TikTok's details for an event about `name` on the current page */
const about = (name: string) => ({
  contents: [{ content_id: location.pathname, content_name: name, content_type: 'product' }],
})

describe('taps on phone numbers', () => {
  it('reach every tool, from the link or anything inside it', () => {
    events.list = listed
    const { span, svg, tools } = page('tel:+447700900000')
    trackPhoneTap(span)
    trackPhoneTap(svg)
    expect(tools.umami).toHaveBeenCalledTimes(2)
    expect(tools.umami).toHaveBeenCalledWith('phone_click', {})
    expect(tools.gtag).toHaveBeenCalledWith('event', 'phone_click', {})
    expect(tools.fbq).toHaveBeenCalledWith('track', 'Contact', {})
    expect(tools.ttq).toHaveBeenCalledWith('Contact', about(''))
  })

  it('leave other links alone', () => {
    events.list = listed
    const { span, tools } = page('/contact')
    trackPhoneTap(span)
    trackPhoneTap(document.body)
    trackPhoneTap(null)
    expect(tools.umami).not.toHaveBeenCalled()
  })

  it('aren’t counted on a site that doesn’t list the event', () => {
    const { span, tools } = page('tel:+447700900000')
    trackPhoneTap(span)
    expect(tools.umami).not.toHaveBeenCalled()
    expect(tools.gtag).not.toHaveBeenCalled()
  })
})

describe('a sent form’s contact details', () => {
  it('are the first email and phone fields with a value', () => {
    const data = new FormData()
    data.set('captcha', 'token@abc')
    data.set('name', 'Sam')
    data.set('email', 'Sam@Example.com')
    data.set('phone', '07700 900000')
    data.set('workEmail', 'other@example.com')
    expect(contactFrom(data)).toEqual({ email: 'Sam@Example.com', phone: '07700 900000' })
    // A phone field with no number in it doesn't hide a later one
    const later = new FormData()
    later.set('phoneType', 'mobile')
    later.set('mobile', '+44 (0)7700 900000')
    expect(contactFrom(later)).toEqual({ phone: '+44 (0)7700 900000' })
    expect(contactFrom(new FormData())).toEqual({})
  })

  it('are hashed as TikTok asks: email trimmed and in lower case, phone in international format', async () => {
    const plain = await hashedContact({ email: 'hello@example.com', phone: '+447700900000' })
    const messy = await hashedContact({ email: '  Hello@Example.COM ', phone: '07700 900 000' })
    const bracketed = await hashedContact({ email: 'hello@example.com', phone: '+44 (0)7700 900000' })
    expect(messy).toEqual(plain)
    expect(bracketed).toEqual(plain)
    expect(plain).toEqual({
      email: '1753bdb368271a785887ddbfb926164f2f7c6a88f609c07ff0401c5572955206',
      phone_number: 'd867b6540ac8db72d860d67d3d612a1621adcf3277573e9299be1153b6d0de15',
    })
    expect(plain?.email).toMatch(/^[0-9a-f]{64}$/)
    expect(plain?.phone_number).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(plain)).not.toContain('example')
    expect(await hashedContact({ phone: '123' })).toBeNull()
    expect(await hashedContact({})).toBeNull()
  })
})

describe('TikTok events', () => {
  const listed = { form_submit: { label: 'Enquiry', plural: 'enquiries', tiktok: 'Lead' } }
  const contact = { email: 'hello@example.com', phone: '07700 900000' }
  const flush = () => new Promise((resolve) => setTimeout(resolve, 20))

  it('carry what they were about, never the contact details', async () => {
    events.list = listed
    const { tools } = page('/contact')
    track('form_submit' as TrackEvent, { form: 'Get in touch' }, contact)
    await flush()
    expect(tools.ttq).toHaveBeenCalledWith('Lead', about('Get in touch'))
    expect(window.ttq?.identify).not.toHaveBeenCalled()
    expect(tools.umami).toHaveBeenCalledWith('form_submit', { form: 'Get in touch' })
  })

  it('identify the sender first, hashed, when matching is on', async () => {
    events.list = listed
    window.__siteTikTokMatch = true
    const order: string[] = []
    const { tools } = page('/contact')
    tools.ttq.mockImplementation(() => order.push('track'))
    window.ttq!.identify = vi.fn(() => order.push('identify'))
    track('form_submit' as TrackEvent, { form: 'Get in touch' }, contact)
    await flush()
    expect(order).toEqual(['identify', 'track'])
    expect(window.ttq!.identify).toHaveBeenCalledWith(
      await hashedContact({ email: contact.email, phone: '+447700900000' }),
    )
    // Other tools never see them
    expect(JSON.stringify(tools.umami.mock.calls)).not.toContain('example')
    expect(JSON.stringify(tools.gtag.mock.calls)).not.toContain('example')
  })

  it('send no identity for an event with no form behind it', async () => {
    events.list = listed
    window.__siteTikTokMatch = true
    const { tools } = page('/contact')
    track('form_submit' as TrackEvent, { form: 'Get in touch' })
    await flush()
    expect(window.ttq?.identify).not.toHaveBeenCalled()
    expect(tools.ttq).toHaveBeenCalledTimes(1)
  })
})

describe('clicks on call and contact links', () => {
  const listed = { cta_click: { label: 'Call button', plural: 'call buttons', tiktok: 'ClickButton' } }

  it('count a listed page, whatever follows its #, and a listed # on any page', () => {
    events.list = listed
    events.ctaLinks = ['/contact', '#book']
    document.body.innerHTML =
      '<a href="/contact#book"><span>Book a call</span></a><a href="#book">Talk to us</a><a href="/about">About</a><a href="https://example.com/contact">Theirs</a>'
    const ttq = vi.fn()
    window.ttq = { track: ttq, page: vi.fn() }
    const [a, b, c, d] = Array.from(document.querySelectorAll('a'))
    trackCtaClick(a.querySelector('span'))
    trackCtaClick(b)
    trackCtaClick(c)
    trackCtaClick(d)
    expect(ttq.mock.calls.map(([event, data]) => [event, data.contents[0].content_name])).toEqual([
      ['ClickButton', 'Book a call'],
      ['ClickButton', 'Talk to us'],
    ])
  })

  it('aren’t counted on a site that doesn’t list the event', () => {
    events.ctaLinks = ['/contact']
    const { span, tools } = page('/contact')
    trackCtaClick(span)
    expect(tools.ttq).not.toHaveBeenCalled()
  })
})

describe('ViewContent', () => {
  it('is sent to Meta and TikTok on the listed pages only, named by the heading', () => {
    events.viewContent = ['/services/']
    const { tools } = page('/contact')
    document.body.insertAdjacentHTML('beforeend', '<main><h1> Web design </h1></main>')
    window.history.replaceState(null, '', '/services/web-design')
    trackView()
    expect(tools.ttq).toHaveBeenCalledWith('ViewContent', about('Web design'))
    expect(tools.fbq).toHaveBeenCalledWith('track', 'ViewContent', { content_name: 'Web design' })
    expect(tools.umami).not.toHaveBeenCalled()
    window.history.replaceState(null, '', '/about')
    trackView()
    expect(tools.ttq).toHaveBeenCalledTimes(1)
  })
})

describe('Google Tag Manager', () => {
  it('gets the site’s events as dataLayer events once it is loaded, never the contact details', async () => {
    events.list = { form_submit: { label: 'Enquiry', plural: 'enquiries' } }
    window.dataLayer = []
    track('form_submit' as TrackEvent, { form: 'Get in touch' }, { email: 'hello@example.com' })
    expect(window.dataLayer).toEqual([])
    window.__siteGtm = true
    track('form_submit' as TrackEvent, { form: 'Get in touch' }, { email: 'hello@example.com' })
    expect(window.dataLayer).toEqual([{ event: 'form_submit', form: 'Get in touch' }])
    window.__siteGtm = undefined
  })
})
