import type { CollectionSlug, Endpoint, PayloadRequest } from 'payload'
import { generateExpiredPayloadCookie } from 'payload/shared'
import QRCode from 'qrcode'

import { site } from '@/site.config'

import { isFullAdmin } from '../access'
import { encryptSecret } from '../secrets'
import { createRateLimit } from '../spam/rateLimit'
import { getServerSideURL } from '../url'
import { appUri, newAppSecret, spacedSecret } from './codes'
import {
  checkCode,
  type CodeKind,
  emailCode,
  emailFailedRecently,
  endSession,
  freshRecoveryCodes,
  getSettings,
  hasMethod,
  lockedMessage,
  type Login,
  type Method,
  methodsOf,
  recoveryLeft,
  releaseLogin,
  saveRecord,
  sendAdminEmail,
  TWO_FACTOR,
  type TwoFactorRecord,
  whoIs,
} from './logins'
import { fromThisSite } from './token'

// POST /api/users/two-factor/…: the two-factor screens' requests (./View.tsx, ./AccountField.tsx).
// A log-in held for its code reaches only `verify`, `email-code` and `log-out`; one held because
// the admin has no two-factor yet can set it up (with a code emailed first, when the site can send
// email, so a password alone isn't enough). Everything else needs an admin who is fully logged in.

const WINDOW = 15 * 60 * 1000
/** Codes tried, and codes emailed, per admin: a flood guard beside the record's wrong-code lock */
const codeTries = createRateLimit({ limit: 30, windowMs: WINDOW })
const emailSends = createRateLimit({ limit: 5, windowMs: WINDOW })

const queues = new Map<string, Promise<unknown>>()

/**
 * One request at a time for each admin (the site runs as one process), so two codes sent at once
 * can't both be counted from the same wrong-code count, or both use the same code.
 */
function oneAtATime<T>(key: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(key) ?? Promise.resolve()).then(task, task)
  const tail = run.catch(() => undefined)
  queues.set(key, tail)
  void tail.then(() => {
    if (queues.get(key) === tail) queues.delete(key)
  })
  return run
}

const reply = (body: object, status = 200, headers?: HeadersInit) =>
  Response.json(body, { headers, status })

const readInput = async (req: PayloadRequest): Promise<Record<string, unknown>> => {
  try {
    const input = await req.json?.()
    return input && typeof input === 'object' ? input : {}
  } catch {
    return {}
  }
}

const text = (value: unknown, max = 40) => (typeof value === 'string' ? value.slice(0, max) : '')
const codeKind = (value: unknown): CodeKind | null =>
  value === 'app' || value === 'email' || value === 'recovery' ? value : null

type In = Exclude<Login, { kind: 'none' }>

/** Who may set a way up: a fully logged-in admin, or a log-in held because it has none yet. */
const canSetUp = (login: In) => login.kind === 'full' || login.kind === 'setup'

type Handler = (args: {
  input: Record<string, unknown>
  login: In
  req: PayloadRequest
}) => Promise<Response>

/** A POST from the site's own admin pages, by someone logged in or held for their code. */
const post = (path: string, handler: Handler): Endpoint => ({
  path: `/two-factor/${path}`,
  method: 'post',
  handler: async (req) => {
    if (!fromThisSite(req.headers)) return reply({ message: 'Please use the admin.' }, 403)
    const first = await whoIs(req.payload, req.headers, req.user, req)
    if (first.kind === 'none') return reply({ message: 'Please log in again.' }, 401)
    const input = await readInput(req)
    return oneAtATime(String(first.userId), async () => {
      // Read again in turn: a request just before may have used a code or locked them out
      const login = await whoIs(req.payload, req.headers, req.user, req)
      if (login.kind === 'none') return reply({ message: 'Please log in again.' }, 401)
      return handler({ input, login, req })
    })
  },
})

/** Checks a code (counting wrong ones), saving what it used up; null when it's right. */
async function wrongCode(
  req: PayloadRequest,
  login: In,
  kind: CodeKind | null,
  code: string,
  options?: { appSecret?: string | null },
) {
  if (!kind) return reply({ message: 'Choose how to enter a code.' }, 400)
  const locked = lockedMessage(login.record)
  if (locked) return reply({ message: locked }, 429)
  if (!codeTries(String(login.userId)))
    return reply({ message: 'Too many tries. Wait a few minutes and try again.' }, 429)
  const result = await checkCode(req.payload, login.record, login.email, kind, code, options)
  if (Object.keys(result.changes).length) {
    await saveRecord(req.payload, login.userId, result.changes, req)
    Object.assign(login, { record: { ...login.record, ...result.changes } })
  }
  return result.ok ? null : reply({ message: result.message }, result.status)
}

/** A code confirming a change: from the app, email or a recovery code. */
async function confirmChange(req: PayloadRequest, login: In, input: Record<string, unknown>) {
  const kind = codeKind(input.using)
  if (kind && kind !== 'recovery' && !methodsOf(login.record)[kind])
    return reply({ message: 'That way isn’t set up for you.' }, 400)
  return wrongCode(req, login, kind, text(input.code))
}

const wayNames: Record<Method, string> = { app: 'An authenticator app', email: 'Email codes' }

/** Tells the admin a way was set up or turned off, in case it wasn't them. */
const tellAdmin = (req: PayloadRequest, login: In, what: string) =>
  sendAdminEmail(req.payload, login.email, {
    heading: 'Two-factor changed',
    preheader: `Two-factor changed on your ${site.name} admin log-in`,
    subject: `Two-factor changed on your ${site.name} admin log-in`,
    text: `${what} for your ${site.name} website admin log-in. If that wasn’t you, change your password now and ask another admin to reset your two-factor.`,
  }).catch((err) => req.payload.logger.error({ err, msg: 'Two-factor email failed' }))

const status: Endpoint = {
  path: '/two-factor/status',
  method: 'get',
  handler: async (req) => {
    const login = await whoIs(req.payload, req.headers, req.user, req)
    if (login.kind === 'none') return reply({ message: 'Please log in again.' }, 401)
    return reply({
      // Whether they may reset another admin's (full admins only, site.fullAdminRole)
      canReset: login.kind === 'full' && isFullAdmin(req.user),
      email: login.email,
      methods: methodsOf(login.record),
      recoveryLeft: recoveryLeft(login.record),
      settings: await getSettings(req.payload, req),
      state: login.kind,
    })
  },
}

/** The code after the password, which finishes the log-in. */
const verify = post('verify', async ({ input, login, req }) => {
  if (login.kind !== 'verify') return reply({ message: 'Please log in again.' }, 401)
  const kind = codeKind(input.using)
  if (kind && kind !== 'recovery' && !methodsOf(login.record)[kind])
    return reply({ message: 'That way isn’t set up for you.' }, 400)
  const wrong = await wrongCode(req, login, kind, text(input.code))
  if (wrong) return wrong
  await releaseLogin(req.payload, login.record, login.token, req)
  return reply({ ok: true, recoveryLeft: kind === 'recovery' ? recoveryLeft(login.record) : null })
})

/** Emails a code: to log in, to set up email codes, to show it's them, or to confirm a change. */
const sendCode = post('email-code', async ({ login, req }) => {
  const allowed =
    login.kind === 'verify'
      ? methodsOf(login.record).email
      : (await getSettings(req.payload, req)).emailWorks
  if (!allowed) return reply({ message: 'Email codes aren’t available.' }, 400)
  const result = await emailCode(
    req.payload,
    login.record,
    login.userId,
    login.email,
    () => emailSends(String(login.userId)),
    req,
  )
  return result.ok ? reply({ ok: true }) : reply({ message: result.message }, result.status)
})

/** The name an authenticator app shows: the site's, with its address when it isn't live. */
function issuer() {
  try {
    const host = new URL(getServerSideURL()).host
    return host === site.domain || host === `www.${site.domain}`
      ? site.name
      : `${site.name} (${host})`
  } catch {
    return site.name
  }
}

/**
 * Setting up an app: a new secret, shown as a QR code to scan (and as text). Held at log-in with
 * no two-factor yet, a code emailed first shows it's the admin and not just someone with their
 * password (unless that email just failed to send: then the password has to do, as on a site that
 * can't send email); moving the app to a new phone needs a code from a way they have.
 */
const startApp = post('app/start', async ({ input, login, req }) => {
  if (!canSetUp(login)) return reply({ message: 'Enter your code first.' }, 403)
  const settings = await getSettings(req.payload, req)
  if (!settings.app)
    return reply({ message: 'Authenticator apps are switched off for this site.' }, 400)
  if (methodsOf(login.record).app) {
    if (login.kind !== 'full') return reply({ message: 'Enter your code first.' }, 403)
    const wrong = await confirmChange(req, login, input)
    if (wrong) return wrong
  } else if (login.kind === 'setup' && settings.emailWorks && !emailFailedRecently(login.record)) {
    const wrong = await wrongCode(req, login, 'email', text(input.code))
    if (wrong) return wrong
  }
  const secret = newAppSecret()
  await saveRecord(req.payload, login.userId, { appPendingSecret: encryptSecret(secret) }, req)
  const uri = appUri(secret, issuer(), login.email)
  return reply({ qr: qrPath(uri), secret: spacedSecret(secret), uri })
})

/** The QR code as an SVG path of its dark squares, with the four-square margin scanners need. */
function qrPath(text: string) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`
    }
  }
  return { path, size: modules.size + 8 }
}

/**
 * Turns on a way (or the app on a new phone) once its code is right. The first way comes with
 * recovery codes, and a log-in held for set-up is finished.
 */
async function turnOn(
  req: PayloadRequest,
  login: In,
  way: Method,
  changes: Partial<TwoFactorRecord>,
) {
  const replacing = way === 'app' && methodsOf(login.record).app
  const recovery = recoveryLeft(login.record) ? null : freshRecoveryCodes()
  const record = {
    ...login.record,
    ...changes,
    ...(recovery && { recoveryCodes: recovery.stored }),
  } as TwoFactorRecord
  await saveRecord(req.payload, login.userId, record, req)
  if (login.kind === 'setup') await releaseLogin(req.payload, record, login.token, req)
  await tellAdmin(
    req,
    login,
    replacing
      ? 'An authenticator app on a new phone was just set up'
      : `${wayNames[way]} ${way === 'app' ? 'was' : 'were'} just set up`,
  )
  return reply({ ok: true, recoveryCodes: recovery?.codes ?? null })
}

const confirmApp = post('app/confirm', async ({ input, login, req }) => {
  if (!canSetUp(login)) return reply({ message: 'Enter your code first.' }, 403)
  const pending = login.record?.appPendingSecret
  if (!pending) return reply({ message: 'Start again to get a new QR code.' }, 400)
  const wrong = await wrongCode(req, login, 'app', text(input.code), { appSecret: pending })
  if (wrong) return wrong
  return turnOn(req, login, 'app', { appPendingSecret: null, appSecret: pending })
})

const confirmEmail = post('email/confirm', async ({ input, login, req }) => {
  if (!canSetUp(login)) return reply({ message: 'Enter your code first.' }, 403)
  if (!(await getSettings(req.payload, req)).email)
    return reply({ message: 'Email codes aren’t available.' }, 400)
  if (methodsOf(login.record).email) return reply({ message: 'Email codes are already on.' }, 400)
  const wrong = await wrongCode(req, login, 'email', text(input.code))
  if (wrong) return wrong
  return turnOn(req, login, 'email', { emailOn: true })
})

/** Turns a way off, confirmed with a code. Not the last one while every admin must have one. */
const turnOff = post('off', async ({ input, login, req }) => {
  if (login.kind !== 'full') return reply({ message: 'Please log in again.' }, 401)
  const method = input.method === 'app' || input.method === 'email' ? input.method : null
  const methods = methodsOf(login.record)
  if (!method || !methods[method]) return reply({ message: 'That way isn’t on.' }, 400)
  const others = method === 'app' ? methods.email : methods.app
  if (!others && (await getSettings(req.payload, req)).required)
    return reply(
      {
        message:
          'Every admin needs two-factor here, so set up another way before turning this one off.',
      },
      400,
    )
  const wrong = await confirmChange(req, login, input)
  if (wrong) return wrong
  await saveRecord(
    req.payload,
    login.userId,
    {
      ...(method === 'app'
        ? { appLastStep: null, appPendingSecret: null, appSecret: null }
        : { emailOn: false }),
      ...(!others && { recoveryCodes: [] }),
    },
    req,
  )
  await tellAdmin(
    req,
    login,
    `${wayNames[method]} ${method === 'app' ? 'was' : 'were'} just turned off`,
  )
  return reply({ ok: true })
})

/** New recovery codes, confirmed with a code; the old ones stop working. */
const newCodes = post('recovery-codes', async ({ input, login, req }) => {
  if (login.kind !== 'full') return reply({ message: 'Please log in again.' }, 401)
  if (!hasMethod(login.record)) return reply({ message: 'Set up two-factor first.' }, 400)
  const wrong = await confirmChange(req, login, input)
  if (wrong) return wrong
  const recovery = freshRecoveryCodes()
  await saveRecord(req.payload, login.userId, { recoveryCodes: recovery.stored }, req)
  return reply({ ok: true, recoveryCodes: recovery.codes })
})

/**
 * Another admin's two-factor cleared (they lost their phone and their recovery codes), confirmed
 * with a code of your own. They set it up again when they next log in.
 */
const reset = post('reset', async ({ input, login, req }) => {
  if (login.kind !== 'full') return reply({ message: 'Please log in again.' }, 401)
  // Resetting someone else's is for full admins (site.fullAdminRole): an editor can't strip an
  // admin's second step
  if (!isFullAdmin(req.user))
    return reply({ message: 'Only a full admin can reset another admin’s two-factor.' }, 403)
  const target =
    typeof input.user === 'number' || typeof input.user === 'string' ? input.user : null
  const admin =
    target === null
      ? null
      : ((await req.payload.findByID({
          collection: req.payload.config.admin.user as CollectionSlug,
          depth: 0,
          disableErrors: true,
          id: target,
          overrideAccess: true,
          req,
        })) as { email?: string | null; id: number | string } | null)
  if (!admin) return reply({ message: 'That admin wasn’t found.' }, 404)
  // Compared after the lookup, which reads "07" as 7
  if (String(admin.id) === String(login.userId))
    return reply({ message: 'Use your own account page for your two-factor.' }, 400)
  if (!hasMethod(login.record))
    return reply({ message: 'Set up two-factor on your own account first.' }, 400)
  const wrong = await confirmChange(req, login, input)
  if (wrong) return wrong
  await req.payload.delete({
    collection: TWO_FACTOR,
    overrideAccess: true,
    req,
    where: { user: { equals: admin.id } },
  })
  if (admin.email) {
    await sendAdminEmail(req.payload, admin.email, {
      heading: 'Two-factor reset',
      preheader: `Your ${site.name} admin two-factor was reset`,
      subject: `Your ${site.name} admin two-factor was reset`,
      text: `${login.email} reset two-factor on your ${site.name} website admin log-in. Set it up again when you next log in. If you didn’t ask for this, tell them.`,
    }).catch((err) => req.payload.logger.error({ err, msg: 'Two-factor email failed' }))
  }
  return reply({ ok: true })
})

/** "Log out" from the code screen: ends the log-in (held or not) and clears its cookie. */
const logOut = post('log-out', async ({ login, req }) => {
  if (login.kind === 'full') {
    if (login.token) await endSession(req.payload, login.token, req)
  } else {
    await saveRecord(
      req.payload,
      login.userId,
      { held: (login.record.held ?? []).filter((h) => h.sid !== login.token.sid) },
      req,
    )
  }
  const users = req.payload.collections[req.payload.config.admin.user as CollectionSlug].config
  return reply({ ok: true }, 200, {
    'Set-Cookie': generateExpiredPayloadCookie({
      collectionAuthConfig: users.auth,
      cookiePrefix: req.payload.config.cookiePrefix,
    }) as string,
  })
})

export const twoFactorEndpoints: Endpoint[] = [
  status,
  verify,
  sendCode,
  startApp,
  confirmApp,
  confirmEmail,
  turnOff,
  newCodes,
  reset,
  logOut,
]
