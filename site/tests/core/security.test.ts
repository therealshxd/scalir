// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { contentSecurityPolicy, securityHeaders, UMAMI_ORIGINS } from '@/core/security'

const directive = (policy: string, name: string) =>
  policy.split('; ').find((d) => d.startsWith(`${name} `)) ?? ''

describe('security headers', () => {
  it('allow what the core loads: Umami, Turnstile, YouTube, TikTok\'s player and Google Maps', () => {
    const policy = contentSecurityPolicy({ dev: false })
    expect(directive(policy, 'script-src')).toContain(UMAMI_ORIGINS[0])
    expect(directive(policy, 'script-src')).toContain('https://challenges.cloudflare.com')
    expect(directive(policy, 'script-src')).not.toContain('unsafe-eval')
    expect(directive(policy, 'frame-src')).toContain('https://www.youtube-nocookie.com')
    expect(directive(policy, 'frame-src')).toContain('https://www.tiktok.com')
    expect(directive(policy, 'frame-src')).toContain('https://www.google.com')
    expect(policy).toContain("object-src 'none'")
    expect(policy).toContain("frame-ancestors 'self'")
  })

  it('add a site’s own frames and Umami server, Stripe only with the shop, eval only in development', () => {
    const policy = contentSecurityPolicy({
      dev: true,
      frames: ['https://w.soundcloud.com'],
      umami: ['https://umami.example.com'],
    })
    expect(directive(policy, 'frame-src')).toContain('https://w.soundcloud.com')
    expect(directive(policy, 'connect-src')).toContain('https://umami.example.com')
    expect(directive(policy, 'script-src')).toContain("'unsafe-eval'")
    expect(policy).not.toContain('stripe')
    expect(contentSecurityPolicy({ dev: false, shop: true })).toContain('https://js.stripe.com')
  })

  it('add a site’s own stylesheets, fonts and media, and nothing more without them', () => {
    const policy = contentSecurityPolicy({
      dev: false,
      styles: ['https://cdn.trustindex.io'],
      fonts: ['https://cdn.trustindex.io'],
      media: ['https://v16m.tiktokcdn.com'],
    })
    expect(directive(policy, 'font-src')).toBe("font-src 'self' data: https://cdn.trustindex.io")
    expect(directive(policy, 'style-src')).toBe(
      "style-src 'self' 'unsafe-inline' https://cdn.trustindex.io",
    )
    expect(directive(policy, 'media-src')).toBe("media-src 'self' blob: https://v16m.tiktokcdn.com")
    const plain = contentSecurityPolicy({ dev: false })
    expect(plain).toContain("style-src 'self' 'unsafe-inline';")
    expect(plain).toContain("media-src 'self' blob:;")
    expect(plain).toContain("font-src 'self' data:;")
  })

  it('send HSTS for two years (subdomains when asked), the payment API only with the shop', () => {
    const keys = Object.fromEntries(securityHeaders({ dev: false }).map((h) => [h.key, h.value]))
    expect(keys['Strict-Transport-Security']).toBe('max-age=63072000')
    expect(keys['Permissions-Policy']).toContain('payment=()')
    const shop = Object.fromEntries(
      securityHeaders({ dev: false, hstsSubdomains: true, shop: true }).map((h) => [
        h.key,
        h.value,
      ]),
    )
    expect(shop['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains')
    expect(shop['Permissions-Policy']).toContain('payment=(self "https://js.stripe.com")')
    expect(keys['X-Content-Type-Options']).toBe('nosniff')
    expect(keys['X-Frame-Options']).toBe('SAMEORIGIN')
  })
})
