// @vitest-environment node
import type { Payload } from 'payload'
import { jwtSign } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import {
  appCodeAt,
  checkAppCode,
  hashCode,
  matchesHash,
  newAppSecret,
  newEmailCode,
  newRecoveryCodes,
  normaliseRecoveryCode,
} from '@/core/two-factor/codes'
import { ADMIN_LOGIN_SECONDS, withTwoFactor } from '@/core/two-factor/plugin'
import { fromThisSite, readLoginToken, sidOf } from '@/core/two-factor/token'

// Two-factor log-in (src/core/two-factor): the codes, and reading the admin's log-in cookie.

beforeAll(() => {
  process.env.PAYLOAD_SECRET ||= 'two-factor-test-secret'
})

describe('authenticator app codes', () => {
  const secret = newAppSecret()
  const now = Date.UTC(2026, 9, 25, 12, 0, 15)
  const step = Math.floor(now / 30_000)

  it('accepts the current code and the ones either side, nothing further', () => {
    expect(checkAppCode(secret, appCodeAt(secret, now), null, now)).toEqual({ step })
    expect(checkAppCode(secret, appCodeAt(secret, now - 30_000), null, now)).toEqual({
      step: step - 1,
    })
    expect(checkAppCode(secret, appCodeAt(secret, now + 30_000), null, now)).toEqual({
      step: step + 1,
    })
    expect(checkAppCode(secret, appCodeAt(secret, now - 90_000), null, now)).toBeNull()
  })

  it('never accepts a code again, or an older one, once one is used, and says so', () => {
    expect(checkAppCode(secret, appCodeAt(secret, now), step, now)).toBe('used')
    expect(checkAppCode(secret, appCodeAt(secret, now - 30_000), step, now)).toBe('used')
    expect(checkAppCode(secret, appCodeAt(secret, now + 30_000), step, now)).toEqual({
      step: step + 1,
    })
  })

  it('takes spaces, refuses anything but six digits', () => {
    const code = appCodeAt(secret, now)
    expect(checkAppCode(secret, `${code.slice(0, 3)} ${code.slice(3)}`, null, now)).toEqual({
      step,
    })
    expect(checkAppCode(secret, `${code}0`, null, now)).toBeNull()
    expect(checkAppCode(secret, 'abcdef', null, now)).toBeNull()
  })
})

describe('emailed and recovery codes', () => {
  it('makes six-digit email codes', () => {
    for (let i = 0; i < 50; i++) expect(newEmailCode()).toMatch(/^\d{6}$/)
  })

  it('makes ten different recovery codes in a readable form', () => {
    const codes = newRecoveryCodes()
    expect(codes).toHaveLength(10)
    expect(new Set(codes).size).toBe(10)
    for (const code of codes) expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$/)
  })

  it('reads a recovery code however it was typed', () => {
    expect(normaliseRecoveryCode(' 7kq4m x2t9p ')).toBe('7KQ4MX2T9P')
    expect(normaliseRecoveryCode('OIL00-11111')).toBe('0110011111')
  })

  it('keeps codes as keyed hashes and matches them', () => {
    const hash = hashCode('123456')
    expect(hash).not.toContain('123456')
    expect(matchesHash('123456', hash)).toBe(true)
    expect(matchesHash('123457', hash)).toBe(false)
    expect(matchesHash('123456', null)).toBe(false)
    expect(matchesHash('123456', 'abc')).toBe(false)
  })
})

describe('the admin log-in cookie', () => {
  const payload = {
    config: { cookiePrefix: 'payload' },
    secret: 'payload-secret',
  } as unknown as Payload
  const sign = (
    fields: Record<string, unknown>,
    secret = 'payload-secret',
    tokenExpiration = 600,
  ) => jwtSign({ fieldsToSign: fields as never, secret, tokenExpiration }).then((r) => r.token)
  const headers = (token: string, more: Record<string, string> = {}) =>
    new Headers({ cookie: `other=1; payload-token=${token}`, ...more })
  const admin = { collection: 'users', email: 'a@example.com', id: 7, sid: 'session-1' }

  it('reads a log-in Payload signed, live or held', async () => {
    const token = await sign(admin)
    expect(readLoginToken(payload, headers(token), 'users')).toMatchObject({
      sid: 'session-1',
      userId: 7,
    })
    expect(sidOf(token)).toBe('session-1')
  })

  it('refuses another key, a changed token, another collection or an expired one', async () => {
    expect(
      readLoginToken(payload, headers(await sign(admin, 'another-secret')), 'users'),
    ).toBeNull()
    const token = await sign(admin)
    const [head, , signature] = token.split('.')
    const forged = Buffer.from(JSON.stringify({ ...admin, id: 1 })).toString('base64url')
    expect(readLoginToken(payload, headers(`${head}.${forged}.${signature}`), 'users')).toBeNull()
    expect(
      readLoginToken(payload, headers(await sign({ ...admin, collection: 'customers' })), 'users'),
    ).toBeNull()
    const expired = await sign(admin, 'payload-secret', 1)
    expect(readLoginToken(payload, headers(expired), 'users', Date.now() + 5_000)).toBeNull()
    expect(readLoginToken(payload, new Headers(), 'users')).toBeNull()
  })

  it('takes only JSON from the site’s own pages', () => {
    const json = { 'content-type': 'application/json', host: 'site.test' }
    expect(fromThisSite(new Headers(json))).toBe(true)
    expect(fromThisSite(new Headers({ ...json, origin: 'https://site.test' }))).toBe(true)
    expect(fromThisSite(new Headers({ ...json, origin: 'https://evil.test' }))).toBe(false)
    expect(fromThisSite(new Headers({ 'content-type': 'text/plain', host: 'site.test' }))).toBe(
      false,
    )
  })
})

describe('how long an admin stays logged in', () => {
  const users = (auth: unknown) => ({ slug: 'users', auth, fields: [] }) as never
  const authOf = (users: unknown) => (withTwoFactor(users as never).auth ?? {}) as object

  it('lasts 7 days, with sessions on', () => {
    expect(ADMIN_LOGIN_SECONDS).toBe(604_800)
    expect(authOf(users(true))).toMatchObject({ tokenExpiration: 604_800, useSessions: true })
  })

  it('keeps a site’s own length and its other log-in settings', () => {
    const forgotPassword = { generateEmailSubject: () => 'Reset' }
    expect(authOf(users({ forgotPassword, tokenExpiration: 3600 }))).toMatchObject({ forgotPassword, tokenExpiration: 3600, useSessions: true })
  })
})
