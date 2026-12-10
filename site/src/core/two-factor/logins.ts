import type { CollectionSlug, Payload, PayloadRequest } from 'payload'

import { site } from '@/site.config'

import { isAdmin } from '../access'
import { chooseDelivery } from '../email/adapter'
import { getEmailDesign } from '../email/design'
import { escapeHTML, renderEmail } from '../email/template'
import { decryptSecret, REVEAL_SECRETS } from '../secrets'
import {
  checkAppCode,
  hashCode,
  matchesHash,
  newEmailCode,
  newRecoveryCodes,
  normaliseRecoveryCode,
} from './codes'
import { readLoginToken, type LoginToken } from './token'

// Two-factor log-in for admins. After the password, Payload has made a session; for an admin who
// has two-factor set up (or must set it up), the session is taken off the user straight away and
// held here instead, so Payload treats that log-in as logged out everywhere (every page, the API,
// GraphQL, the site's own routes) until the code is in, and the request that logged in stops
// counting as the admin too (a GraphQL request can run more operations after its log-in). Only
// the two-factor endpoints accept a held log-in, by checking its cookie themselves. The code puts
// the session back.

/** The hidden collection with each admin's two-factor record. */
export const TWO_FACTOR = 'two-factor'

/** How long a log-in waits for its code, and an emailed code lasts */
const HOLD_MS = 15 * 60 * 1000
const EMAIL_CODE_MS = 10 * 60 * 1000
/** Wrong codes in a row before codes are refused for LOCK_MS */
const MAX_WRONG = 5
const LOCK_MS = 15 * 60 * 1000

export type Method = 'app' | 'email'
export type CodeKind = Method | 'recovery'
export type Held = { expiresAt: string; sid: string }
export type RecoveryCode = { hash: string; usedAt: string | null }

/** An admin's two-factor record. Server only: nothing here ever goes to a browser. */
export type TwoFactorRecord = {
  id: number | string
  appLastStep?: number | null
  appPendingSecret?: string | null
  appSecret?: string | null
  emailCode?: string | null
  emailCodeExpiresAt?: string | null
  emailCodeSentAt?: string | null
  /** When an email to the admin last failed to send (a first set-up can then do without one) */
  emailFailedAt?: string | null
  emailOn?: boolean | null
  held?: Held[] | null
  lockedUntil?: string | null
  recoveryCodes?: RecoveryCode[] | null
  wrongCodes?: number | null
}

export type TwoFactorSettings = {
  /** Can admins set up an authenticator app, or email codes */
  app: boolean
  email: boolean
  /**
   * The site can send email (Email → Sending) to the admin's own inbox, so a code can show they
   * have it. Not where every email goes to one test address (`EMAIL_OVERRIDE_TO`, staging)
   */
  emailWorks: boolean
  /** Every admin must have two-factor */
  required: boolean
}

type Req = Partial<PayloadRequest>
type Session = { createdAt?: Date | string | null; expiresAt: Date | string; id: string }
type AdminDoc = { email?: string | null; id: number | string; sessions?: Session[] | null }

const adminSlug = (payload: Payload) => payload.config.admin.user as CollectionSlug
const live = (at: Date | string | null | undefined, now = Date.now()) =>
  Boolean(at) && new Date(at!).getTime() > now

/**
 * Site settings → Security. Email codes need the site's email sending set up (Email → Sending), so
 * without it they aren't offered; and with both switched off, the app still is, so nobody can be
 * required to set up something that doesn't exist.
 */
export async function getSettings(payload: Payload, req?: Req): Promise<TwoFactorSettings> {
  const [settings, email] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', depth: 0, req, select: { twoFactor: true } }),
    // Read as sending reads them, so a saved key that can't be decrypted doesn't count. Not with
    // the caller's req: its context would keep revealing secrets for the rest of the request
    payload.findGlobal({
      slug: 'email-settings',
      context: REVEAL_SECRETS,
      depth: 0,
      select: { provider: true, resendApiKey: true, smtp: true },
    }),
  ])
  const own = (
    settings as { twoFactor?: Partial<Record<'app' | 'email' | 'required', boolean | null>> }
  ).twoFactor
  const emailWorks =
    !process.env.EMAIL_OVERRIDE_TO &&
    (Boolean(chooseDelivery(email)) || Boolean(process.env.EMAIL_PREVIEW_DIR))
  const emailOn = own?.email !== false && emailWorks
  return {
    app: own?.app !== false || !emailOn,
    email: emailOn,
    emailWorks,
    // Required only when switched on (Site settings → Two-factor log-in); off by default
    required: own?.required === true,
  }
}

export async function getRecord(payload: Payload, userId: number | string, req?: Req) {
  const { docs } = await payload.find({
    collection: TWO_FACTOR,
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: { user: { equals: userId } },
  })
  return (docs[0] as unknown as TwoFactorRecord | undefined) ?? null
}

export async function saveRecord(
  payload: Payload,
  userId: number | string,
  data: Partial<TwoFactorRecord>,
  req?: Req,
) {
  const record = await getRecord(payload, userId, req)
  const { id: _, ...own } = data
  // The generated type has its JSON fields loosely typed; TwoFactorRecord is the real shape
  const changes = own as Record<string, unknown>
  if (record) {
    await payload.update({
      collection: TWO_FACTOR,
      data: changes,
      depth: 0,
      id: record.id,
      overrideAccess: true,
      req,
    })
  } else {
    await payload.create({
      collection: TWO_FACTOR,
      data: { ...changes, user: userId as number },
      depth: 0,
      overrideAccess: true,
      req,
    })
  }
}

export const methodsOf = (record: TwoFactorRecord | null) => ({
  app: Boolean(record?.appSecret),
  email: Boolean(record?.emailOn),
})

export const hasMethod = (record: TwoFactorRecord | null) =>
  Boolean(record?.appSecret || record?.emailOn)

export const recoveryLeft = (record: TwoFactorRecord | null) =>
  (record?.recoveryCodes ?? []).filter((c) => !c.usedAt).length

/**
 * Payload's afterLogin hook (also run by a password reset, which logs in too): an admin with
 * two-factor, or without it while it's required, has their new session held until the code is in.
 * True when it was held.
 */
export async function holdLogin({
  req,
  sid,
  user,
}: {
  req: PayloadRequest
  sid: string | null
  user: AdminDoc
}) {
  const payload = req.payload
  if (!sid) throw new Error('Two-factor log-in needs sessions (auth.useSessions)')
  const [settings, record] = await Promise.all([
    getSettings(payload, req),
    getRecord(payload, user.id, req),
  ])
  if (!hasMethod(record) && !settings.required) return false

  const session = (user.sessions ?? []).find((s) => s.id === sid)
  const sessions = (user.sessions ?? []).filter((s) => s.id !== sid)
  await payload.db.updateOne({
    collection: adminSlug(payload),
    data: { sessions },
    id: user.id,
    req,
    returning: false,
  })
  user.sessions = sessions

  const now = Date.now()
  const expiresAt = new Date(
    Math.min(now + HOLD_MS, session ? new Date(session.expiresAt).getTime() : now + HOLD_MS),
  ).toISOString()
  const held = [...(record?.held ?? []).filter((h) => live(h.expiresAt, now)), { expiresAt, sid }]
  // A handful of log-ins waiting at once is plenty; the oldest go first
  await saveRecord(payload, user.id, { held: held.slice(-5) }, req)
  return true
}

/** Forgets log-ins waiting for their code (a new password), all but `keep`. */
export async function dropHeldLogins(
  payload: Payload,
  userId: number | string,
  keep: string | null,
  req?: Req,
) {
  const record = await getRecord(payload, userId, req)
  if (!record?.held?.length) return
  await saveRecord(payload, userId, { held: record.held.filter((h) => h.sid === keep) }, req)
}

/** Puts a held session back on the admin, so Payload counts the log-in from now on. */
export async function releaseLogin(
  payload: Payload,
  record: TwoFactorRecord | null,
  token: LoginToken,
  req?: Req,
) {
  const slug = adminSlug(payload)
  const user = (await payload.db.findOne({
    collection: slug,
    req,
    where: { id: { equals: token.userId } },
  })) as AdminDoc | null
  if (!user) return
  const now = Date.now()
  const sessions = (user.sessions ?? []).filter((s) => live(s.expiresAt, now))
  if (!sessions.some((s) => s.id === token.sid)) {
    sessions.push({
      createdAt: new Date(now),
      expiresAt: new Date(token.exp * 1000),
      id: token.sid,
    })
  }
  await payload.db.updateOne({
    collection: slug,
    data: { sessions },
    id: user.id,
    req,
    returning: false,
  })
  await saveRecord(
    payload,
    token.userId,
    { held: (record?.held ?? []).filter((h) => h.sid !== token.sid && live(h.expiresAt, now)) },
    req,
  )
}

/** Ends a fully logged-in session, as Payload's log-out does. */
export async function endSession(payload: Payload, token: LoginToken, req?: Req) {
  const slug = adminSlug(payload)
  const user = (await payload.db.findOne({
    collection: slug,
    req,
    where: { id: { equals: token.userId } },
  })) as AdminDoc | null
  if (!user?.sessions?.some((s) => s.id === token.sid)) return
  await payload.db.updateOne({
    collection: slug,
    data: { sessions: user.sessions.filter((s) => s.id !== token.sid) },
    id: user.id,
    req,
    returning: false,
  })
}

/**
 * Who a request is: an admin logged in, a log-in held for its code (`verify`) or for setting
 * two-factor up (`setup`, the admin has none yet), or nobody. Which of the two a held log-in is
 * comes from the record each time, so setting up or turning off a way elsewhere carries over.
 */
export type Login =
  | { kind: 'none' }
  | {
      email: string
      kind: 'full'
      record: TwoFactorRecord | null
      token: LoginToken | null
      userId: number | string
    }
  | {
      email: string
      kind: 'setup' | 'verify'
      record: TwoFactorRecord
      token: LoginToken
      userId: number | string
    }

export async function whoIs(
  payload: Payload,
  headers: Headers,
  user: unknown,
  req?: Req,
): Promise<Login> {
  const slug = adminSlug(payload)
  if (isAdmin(user)) {
    return {
      email: user.email ?? '',
      kind: 'full',
      record: await getRecord(payload, user.id, req),
      token: readLoginToken(payload, headers, slug),
      userId: user.id,
    }
  }
  const token = readLoginToken(payload, headers, slug)
  if (!token) return { kind: 'none' }
  const record = await getRecord(payload, token.userId, req)
  const held = record?.held?.some((h) => h.sid === token.sid && live(h.expiresAt))
  if (!record || !held) return { kind: 'none' }
  const admin = (await payload.findByID({
    collection: slug,
    depth: 0,
    disableErrors: true,
    id: token.userId,
    overrideAccess: true,
    req,
  })) as AdminDoc | null
  if (!admin) return { kind: 'none' }
  return {
    email: admin.email ?? '',
    kind: hasMethod(record) ? 'verify' : 'setup',
    record,
    token,
    userId: admin.id,
  }
}

/** The changes to save after a code: what it used up, or the wrong-code count and lock. */
export type CodeResult =
  | { changes: Partial<TwoFactorRecord>; ok: true }
  | { changes: Partial<TwoFactorRecord>; message: string; ok: false; status: number }

/** An email to the admin failed to send in the last 15 minutes. */
export const emailFailedRecently = (record: TwoFactorRecord | null) =>
  Boolean(record?.emailFailedAt) &&
  Date.now() - new Date(record!.emailFailedAt!).getTime() < HOLD_MS

/** Why codes are being refused right now, or null. */
export function lockedMessage(record: Pick<TwoFactorRecord, 'lockedUntil'> | null) {
  if (!live(record?.lockedUntil)) return null
  const until = new Date(record!.lockedUntil!).toLocaleTimeString(site.locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: site.timeZone,
  })
  return `Too many wrong codes, so codes are refused until ${until}. If that wasn’t you, change your password.`
}

/**
 * Checks a code of one kind against the record: the app (or `appSecret` to check a new app's first
 * code), the code last emailed, or an unused recovery code. Five wrong codes in a row refuse every
 * code for 15 minutes and email the admin.
 */
export async function checkCode(
  payload: Payload,
  record: TwoFactorRecord | null,
  email: string,
  kind: CodeKind,
  code: string,
  { appSecret }: { appSecret?: string | null } = {},
): Promise<CodeResult> {
  const locked = lockedMessage(record)
  if (locked) return { changes: {}, message: locked, ok: false, status: 429 }
  const now = Date.now()
  const typed = code.trim()

  if (kind === 'app') {
    const stored = appSecret ?? record?.appSecret
    const secret = stored ? decryptSecret(stored) : null
    if (stored && !secret) {
      // Saved with another PAYLOAD_SECRET (e.g. a database copied from another server)
      payload.logger.error({ msg: 'Two-factor: an admin’s app key can’t be decrypted' })
      return {
        changes: {},
        message:
          'Your authenticator app can’t be checked on this site (its key was saved with another secret). Ask another admin to reset your two-factor.',
        ok: false,
        status: 409,
      }
    }
    const result = secret
      ? checkAppCode(secret, typed, appSecret ? null : record?.appLastStep, now)
      : null
    if (result === 'used') {
      return {
        changes: {},
        message: 'That code has just been used. Wait for the app’s next code, then enter it.',
        ok: false,
        status: 400,
      }
    }
    if (result) return { changes: { appLastStep: result.step, wrongCodes: 0 }, ok: true }
  }
  if (kind === 'email') {
    const digits = typed.replace(/\s/g, '')
    if (live(record?.emailCodeExpiresAt, now) && matchesHash(digits, record?.emailCode)) {
      return { changes: { emailCode: null, emailCodeExpiresAt: null, wrongCodes: 0 }, ok: true }
    }
  }
  if (kind === 'recovery') {
    const normal = normaliseRecoveryCode(typed)
    const codes = record?.recoveryCodes ?? []
    const index = codes.findIndex((c) => !c.usedAt && matchesHash(normal, c.hash))
    if (index >= 0) {
      const recoveryCodes = codes.map((c, i) =>
        i === index ? { ...c, usedAt: new Date(now).toISOString() } : c,
      )
      return { changes: { recoveryCodes, wrongCodes: 0 }, ok: true }
    }
  }

  const wrong = (record?.wrongCodes ?? 0) + 1
  if (wrong >= MAX_WRONG) {
    const lockedUntil = new Date(now + LOCK_MS).toISOString()
    await sendAdminEmail(payload, email, {
      heading: 'Codes refused for 15 minutes',
      preheader: `Wrong codes for your ${site.name} admin log-in`,
      subject: `Wrong codes for your ${site.name} admin log-in`,
      text: `Five wrong two-factor codes were just entered for your ${site.name} website admin log-in, so codes are refused for 15 minutes. If that was you, wait and try again. If it wasn’t, someone knows your password: change it now with “Forgot password” on the admin’s log-in page.`,
    }).catch((err) => payload.logger.error({ err, msg: 'Two-factor lock email failed' }))
    const changes = { emailCode: null, emailCodeExpiresAt: null, lockedUntil, wrongCodes: 0 }
    return { changes, message: lockedMessage(changes)!, ok: false, status: 429 }
  }
  const left = MAX_WRONG - wrong
  return {
    changes: { wrongCodes: wrong },
    message: `That code isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left before codes are refused for 15 minutes.`,
    ok: false,
    status: 400,
  }
}

/**
 * Emails a new six-digit code (to log in, to set up email codes, to show it's them, or to confirm
 * a change). `allow` is the caller's rate limit, asked only once nothing else refuses.
 */
export async function emailCode(
  payload: Payload,
  record: TwoFactorRecord | null,
  userId: number | string,
  email: string,
  allow: () => boolean,
  req?: Req,
): Promise<{ message: string; ok: false; status: number } | { ok: true }> {
  const locked = lockedMessage(record)
  if (locked) return { message: locked, ok: false, status: 429 }
  const now = Date.now()
  if (record?.emailCodeSentAt && now - new Date(record.emailCodeSentAt).getTime() < 30_000) {
    return {
      message: 'A code is on its way. Wait half a minute before asking for another.',
      ok: false,
      status: 429,
    }
  }
  if (!allow()) {
    return {
      message: 'Too many codes asked for. Wait a few minutes and try again.',
      ok: false,
      status: 429,
    }
  }
  const code = newEmailCode()
  // The code stays out of the subject: when sending isn't set up, the subject is logged
  const sent = await sendAdminEmail(payload, email, {
    code,
    heading: 'Your log-in code',
    preheader: `${code} is your ${site.name} admin code`,
    subject: `Your ${site.name} admin code`,
    text: `Enter this code in the ${site.name} website admin. It works for 10 minutes. If you didn’t just ask for it, someone knows your password: change it now with “Forgot password” on the admin’s log-in page.`,
  }).catch((err) => {
    payload.logger.error({ err, msg: 'Two-factor code email failed' })
    return false
  })
  if (!sent) {
    await saveRecord(payload, userId, { emailFailedAt: new Date(now).toISOString() }, req)
    return {
      message: 'The website couldn’t send the email, so no code went out.',
      ok: false,
      status: 503,
    }
  }
  await saveRecord(
    payload,
    userId,
    {
      emailCode: hashCode(code),
      emailCodeExpiresAt: new Date(now + EMAIL_CODE_MS).toISOString(),
      emailCodeSentAt: new Date(now).toISOString(),
    },
    req,
  )
  return { ok: true }
}

/** New recovery codes to show once, and their hashes to keep. */
export function freshRecoveryCodes() {
  const codes = newRecoveryCodes()
  return {
    codes,
    stored: codes.map((code) => ({ hash: hashCode(normaliseRecoveryCode(code)), usedAt: null })),
  }
}

/**
 * An email to an admin about their log-in, in the site's email design. False when the site has no
 * email sending set up (the adapter only logged it; written to EMAIL_PREVIEW_DIR locally counts).
 */
export async function sendAdminEmail(
  payload: Payload,
  to: string,
  {
    code,
    heading,
    preheader,
    subject,
    text,
  }: { code?: string; heading: string; preheader: string; subject: string; text: string },
) {
  const design = await getEmailDesign(payload)
  const codeHtml = code
    ? `<p style="font-size:32px;line-height:1.2;font-weight:700;letter-spacing:6px">${escapeHTML(code)}</p>`
    : ''
  const result = (await payload.sendEmail({
    html: renderEmail(design, {
      html: `<h2>${escapeHTML(heading)}</h2>${codeHtml}<p>${escapeHTML(text)}</p>`,
      preheader,
    }),
    subject,
    text: code ? `${code}\n\n${text}` : text,
    to,
  })) as { skipped?: boolean } | undefined
  return !result?.skipped || Boolean(process.env.EMAIL_PREVIEW_DIR)
}
