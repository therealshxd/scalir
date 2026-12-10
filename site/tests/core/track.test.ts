import { afterEach, describe, expect, it, vi } from 'vitest'

import { trackPhoneTap } from '@/core/analytics/track'

const events = vi.hoisted(() => ({ list: {} as Record<string, object> }))
vi.mock('@/site.config', () => ({
  site: {
    analytics: {
      get events() {
        return events.list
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
  window.ttq = { track: tools.ttq, page: vi.fn() }
  return { span: document.querySelector('span')!, svg: document.querySelector('svg')!, tools }
}

afterEach(() => {
  events.list = {}
  document.body.innerHTML = ''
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
    expect(tools.ttq).toHaveBeenCalledWith('Contact', {})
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
