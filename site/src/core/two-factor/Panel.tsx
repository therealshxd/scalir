'use client'

import { Button, useConfig } from '@payloadcms/ui'
import React, { useEffect, useRef, useState } from 'react'

import { site } from '@/site.config'

import { type AppStart, twoFactorCall, type Methods, type Settings, type Using } from './api'

// The two-factor screens' parts: entering a code, setting up an app or email codes, and the
// recovery codes. The code screen (./View.tsx) and the account page (./AccountField.tsx) share
// them. No <form>s: on the account page they'd sit inside the Users document's form, whose submit
// would save the document too; Enter in a code box does the step instead. Styled in
// src/core/admin/core.scss (.two-factor).

const base = 'two-factor'

/** The admins' collection in the API, e.g. /api/users */
export const useApiBase = () => {
  const { config } = useConfig()
  return `${config.serverURL ?? ''}${config.routes.api}/${config.admin.user}`
}

/** Runs a request, keeping whether it's busy and what went wrong. */
export function useRequest() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run, setError }
}

export function ErrorText({ error }: { error: string | null }) {
  return error ? (
    <p className={`${base}__error`} role="alert">
      {error}
    </p>
  ) : null
}

const digitsOnly = (code: string) => code.replace(/\s/g, '')
export const codeReady = (using: Using, code: string) =>
  using === 'recovery' ? code.replace(/[\s-]/g, '').length === 10 : /^\d{6}$/.test(digitsOnly(code))

/** A code box: six digits, or a recovery code. Enter does `onEnter` once the code looks whole. */
export function CodeField({
  id,
  label,
  onChange,
  onEnter,
  using,
  value,
}: {
  id: string
  label: string
  onChange: (value: string) => void
  onEnter: () => void
  using: Using
  value: string
}) {
  const recovery = using === 'recovery'
  return (
    <div className={`${base}__field`}>
      <label className={`${base}__label`} htmlFor={id}>
        {label}
      </label>
      <input
        autoComplete={recovery ? 'off' : 'one-time-code'}
        autoFocus
        className={`${base}__input`}
        id={id}
        inputMode={recovery ? 'text' : 'numeric'}
        maxLength={recovery ? 13 : 7}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          // Never the document form around the account panel
          e.preventDefault()
          if (codeReady(using, value)) onEnter()
        }}
        spellCheck={false}
        value={value}
      />
    </div>
  )
}

/** "Email me a code", then "Send another". `onUnsent` hears when the site couldn't send it. */
export function EmailCodeButton({
  apiBase,
  email,
  onSent,
  onUnsent,
  sent,
}: {
  apiBase: string
  email: string
  onSent: () => void
  onUnsent?: () => void
  sent: boolean
}) {
  const { busy, error, run } = useRequest()
  return (
    <div className={`${base}__email`}>
      <p>
        {sent
          ? `We’ve emailed a code to ${email}. It works for 10 minutes.`
          : `We’ll email a 6-digit code to ${email}.`}
      </p>
      <Button
        buttonStyle={sent ? 'secondary' : 'primary'}
        disabled={busy}
        onClick={() =>
          run(async () => {
            try {
              await twoFactorCall(apiBase, 'email-code', {})
            } catch (err) {
              if ((err as { status?: number }).status === 503) onUnsent?.()
              throw err
            }
            onSent()
          })
        }
        size="small"
      >
        {busy ? 'Sending…' : sent ? 'Send another code' : 'Email me a code'}
      </Button>
      <ErrorText error={error} />
    </div>
  )
}

/** Recovery codes, shown once: copy or download them, then carry on. */
export function RecoveryCodes({
  codes,
  doneLabel,
  onDone,
}: {
  codes: string[]
  doneLabel: string
  onDone: () => void
}) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const text = codes.join('\n')
  const download = () => {
    const file = new Blob(
      [
        `${site.name} admin recovery codes\n\n${text}\n\nEach code works once, if you can’t get a code from your app or email.\n`,
      ],
      { type: 'text/plain' },
    )
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = `${site.domain.replace(/\..*$/, '') || 'site'}-recovery-codes.txt`
    link.click()
    URL.revokeObjectURL(link.href)
  }
  return (
    <div className={`${base}__recovery`}>
      <h2 className={`${base}__heading`}>Save your recovery codes</h2>
      <p>
        If you lose your phone or can’t get your email, each of these codes lets you log in once.
        Keep them somewhere safe, such as a password manager. You won’t see them again.
      </p>
      <ul className={`${base}__codes`}>
        {codes.map((code) => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ul>
      <div className={`${base}__actions`}>
        <Button
          buttonStyle="secondary"
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(() => setCopied(true))
          }}
          size="small"
        >
          {copied ? 'Copied' : 'Copy'}
        </Button>
        <Button buttonStyle="secondary" onClick={download} size="small">
          Download
        </Button>
      </div>
      <label className={`${base}__check`}>
        <input checked={saved} onChange={(e) => setSaved(e.target.checked)} type="checkbox" />
        I’ve saved my recovery codes
      </label>
      <Button disabled={!saved} onClick={onDone}>
        {doneLabel}
      </Button>
    </div>
  )
}

/**
 * Setting up an authenticator app: scan the QR code, then enter the code the app shows. With
 * `prove` (held at log-in with no two-factor yet), a code emailed to the admin comes first;
 * `started` is a set-up already begun (moving the app to a new phone, confirmed with a code).
 */
export function AppSetup({
  apiBase,
  email,
  onCancel,
  onDone,
  prove = false,
  started,
}: {
  apiBase: string
  email: string
  onCancel?: () => void
  onDone: (recoveryCodes: string[] | null) => void
  prove?: boolean
  started?: AppStart
}) {
  const [setup, setSetup] = useState<AppStart | null>(started ?? null)
  const [sent, setSent] = useState(false)
  const [unsent, setUnsent] = useState(false)
  const [proof, setProof] = useState('')
  const [code, setCode] = useState('')
  const start = useRequest()
  const confirm = useRequest()
  const begun = useRef(Boolean(started))

  const begin = (body: Record<string, unknown> = {}) =>
    start.run(async () => setSetup(await twoFactorCall<AppStart>(apiBase, 'app/start', body)))

  useEffect(() => {
    // Once: a second start would replace the key behind the QR code on screen
    if (begun.current || prove) return
    begun.current = true
    void begin()
  })

  const cancel = onCancel && (
    <Button buttonStyle="secondary" onClick={onCancel}>
      Cancel
    </Button>
  )

  if (!setup && prove) {
    const next = () => begin({ code: digitsOnly(proof) })
    return (
      <div className={`${base}__setup`}>
        <p>First, to show it’s you, enter a code we email you.</p>
        <EmailCodeButton
          apiBase={apiBase}
          email={email}
          onSent={() => setSent(true)}
          onUnsent={() => setUnsent(true)}
          sent={sent}
        />
        {sent && (
          <CodeField
            id="two-factor-proof-code"
            label="Enter the code from the email"
            onChange={setProof}
            onEnter={next}
            using="email"
            value={proof}
          />
        )}
        <ErrorText error={start.error} />
        <div className={`${base}__actions`}>
          {sent && (
            <Button disabled={start.busy || !codeReady('email', proof)} onClick={next}>
              {start.busy ? 'Checking…' : 'Continue'}
            </Button>
          )}
          {unsent && (
            // The site can't send email right now, so the password has to do
            <Button buttonStyle="secondary" disabled={start.busy} onClick={() => begin()}>
              Set up the app without it
            </Button>
          )}
          {cancel}
        </div>
      </div>
    )
  }
  if (!setup) {
    return (
      <div className={`${base}__setup`}>
        {start.error ? <ErrorText error={start.error} /> : <p>Making your QR code…</p>}
        {start.error && (
          <div className={`${base}__actions`}>
            <Button onClick={() => begin()}>Try again</Button>
            {cancel}
          </div>
        )}
      </div>
    )
  }

  const turnOn = () =>
    confirm.run(async () => {
      const result = await twoFactorCall<{ recoveryCodes: string[] | null }>(
        apiBase,
        'app/confirm',
        { code: digitsOnly(code) },
      )
      onDone(result.recoveryCodes)
    })
  return (
    <div className={`${base}__setup`}>
      <ol className={`${base}__steps`}>
        <li>
          <p>
            Open an authenticator app on your phone (such as Google Authenticator, Microsoft
            Authenticator or 1Password), add an account and scan this QR code.
          </p>
          <svg
            aria-label="QR code to scan with your authenticator app"
            className={`${base}__qr`}
            role="img"
            shapeRendering="crispEdges"
            viewBox={`0 0 ${setup.qr.size} ${setup.qr.size}`}
          >
            <rect fill="#fff" height={setup.qr.size} width={setup.qr.size} />
            <path d={setup.qr.path} fill="#000" />
          </svg>
          <p className={`${base}__small`}>
            Can’t scan it? Type in this key instead: <code>{setup.secret}</code>
            <br />
            <a href={setup.uri}>On this phone? Open it in your app</a>
          </p>
        </li>
        <li>
          <CodeField
            id="two-factor-app-code"
            label={`Enter the 6-digit code the app shows for ${site.name}`}
            onChange={setCode}
            onEnter={turnOn}
            using="app"
            value={code}
          />
        </li>
      </ol>
      <ErrorText error={confirm.error} />
      <div className={`${base}__actions`}>
        <Button disabled={confirm.busy || !codeReady('app', code)} onClick={turnOn}>
          {confirm.busy ? 'Checking…' : 'Turn on'}
        </Button>
        {cancel}
      </div>
    </div>
  )
}

/** Setting up email codes: one is emailed, and entering it turns them on. */
export function EmailSetup({
  apiBase,
  email,
  onCancel,
  onDone,
}: {
  apiBase: string
  email: string
  onCancel?: () => void
  onDone: (recoveryCodes: string[] | null) => void
}) {
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const confirm = useRequest()
  const turnOn = () =>
    confirm.run(async () => {
      const result = await twoFactorCall<{ recoveryCodes: string[] | null }>(
        apiBase,
        'email/confirm',
        { code: digitsOnly(code) },
      )
      onDone(result.recoveryCodes)
    })
  return (
    <div className={`${base}__setup`}>
      <EmailCodeButton apiBase={apiBase} email={email} onSent={() => setSent(true)} sent={sent} />
      {sent && (
        <CodeField
          id="two-factor-email-code"
          label="Enter the code from the email"
          onChange={setCode}
          onEnter={turnOn}
          using="email"
          value={code}
        />
      )}
      <ErrorText error={confirm.error} />
      <div className={`${base}__actions`}>
        {sent && (
          <Button disabled={confirm.busy || !codeReady('email', code)} onClick={turnOn}>
            {confirm.busy ? 'Checking…' : 'Turn on'}
          </Button>
        )}
        {onCancel && (
          <Button buttonStyle="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  )
}

const usingLabels: Record<Using, string> = {
  app: 'Authenticator app',
  email: 'Email',
  recovery: 'Recovery code',
}

/** Choosing where the code comes from: the ways the admin has, and a recovery code. */
export function UsingChoice({
  methods,
  name,
  onChange,
  using,
}: {
  methods: Methods
  name: string
  onChange: (using: Using) => void
  using: Using
}) {
  const ways = (['app', 'email', 'recovery'] as const).filter((w) => w === 'recovery' || methods[w])
  return (
    <fieldset className={`${base}__using`}>
      <legend className={`${base}__label`}>Use</legend>
      {ways.map((way) => (
        <label key={way}>
          <input
            checked={using === way}
            name={name}
            onChange={() => onChange(way)}
            type="radio"
            value={way}
          />
          {usingLabels[way]}
        </label>
      ))}
    </fieldset>
  )
}

/** A code to confirm a change on the account page (turning a way off, new recovery codes). */
export function ConfirmWithCode({
  apiBase,
  busyLabel,
  email,
  label,
  methods,
  onCancel,
  onConfirm,
}: {
  apiBase: string
  busyLabel: string
  email: string
  label: string
  methods: Methods
  onCancel: () => void
  onConfirm: (using: Using, code: string) => Promise<void>
}) {
  const [using, setUsing] = useState<Using>(methods.app ? 'app' : 'email')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const { busy, error, run } = useRequest()
  const confirm = () => run(() => onConfirm(using, using === 'recovery' ? code : digitsOnly(code)))
  return (
    <div className={`${base}__confirm`}>
      <UsingChoice
        methods={methods}
        name="two-factor-confirm-using"
        onChange={(next) => {
          setUsing(next)
          setCode('')
        }}
        using={using}
      />
      {using === 'email' && (
        <EmailCodeButton apiBase={apiBase} email={email} onSent={() => setSent(true)} sent={sent} />
      )}
      {(using !== 'email' || sent) && (
        <CodeField
          id="two-factor-confirm-code"
          label={using === 'recovery' ? 'Enter a recovery code' : 'Enter your code to confirm'}
          onChange={setCode}
          onEnter={confirm}
          using={using}
          value={code}
        />
      )}
      <ErrorText error={error} />
      <div className={`${base}__actions`}>
        <Button disabled={busy || !codeReady(using, code)} onClick={confirm}>
          {busy ? busyLabel : label}
        </Button>
        <Button buttonStyle="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/** The code after the password. */
function Verify({
  apiBase,
  email,
  methods,
  next,
  onLogOut,
}: {
  apiBase: string
  email: string
  methods: Methods
  next: string
  onLogOut: () => void
}) {
  const [using, setUsing] = useState<Using>(methods.app ? 'app' : 'email')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [left, setLeft] = useState<number | null>(null)
  const { busy, error, run } = useRequest()

  if (left !== null) {
    return (
      <div className={`${base}__stack`}>
        <h1 className={`${base}__heading`}>You’re logged in</h1>
        <p>
          {left === 0
            ? 'That was your last recovery code. Make new ones from your account page now.'
            : `You have ${left} recovery ${left === 1 ? 'code' : 'codes'} left. You can make new ones from your account page.`}
        </p>
        <Button onClick={() => window.location.assign(next)}>Continue</Button>
      </div>
    )
  }

  const choose = (way: Using) => {
    setUsing(way)
    setCode('')
  }
  const logIn = () =>
    run(async () => {
      const result = await twoFactorCall<{ recoveryLeft: number | null }>(apiBase, 'verify', {
        code: using === 'recovery' ? code : digitsOnly(code),
        using,
      })
      if (result.recoveryLeft !== null) setLeft(result.recoveryLeft)
      else window.location.assign(next)
    })
  return (
    <div className={`${base}__stack`}>
      <h1 className={`${base}__heading`}>Enter your code</h1>
      {using === 'app' && (
        <p>Open your authenticator app and enter the 6-digit code for {site.name}.</p>
      )}
      {using === 'email' && (
        <EmailCodeButton apiBase={apiBase} email={email} onSent={() => setSent(true)} sent={sent} />
      )}
      {using === 'recovery' && (
        <p>
          Enter one of the recovery codes you saved when you set up two-factor. Each works once.
        </p>
      )}
      {(using !== 'email' || sent) && (
        <CodeField
          id="two-factor-code"
          label={using === 'recovery' ? 'Recovery code' : 'Code'}
          onChange={setCode}
          onEnter={logIn}
          using={using}
          value={code}
        />
      )}
      <ErrorText error={error} />
      {(using !== 'email' || sent) && (
        <Button disabled={busy || !codeReady(using, code)} onClick={logIn}>
          {busy ? 'Checking…' : 'Log in'}
        </Button>
      )}
      <ul className={`${base}__links`}>
        {using !== 'app' && methods.app && (
          <li>
            <button onClick={() => choose('app')} type="button">
              Use my authenticator app
            </button>
          </li>
        )}
        {using !== 'email' && methods.email && (
          <li>
            <button onClick={() => choose('email')} type="button">
              Email me a code instead
            </button>
          </li>
        )}
        {using !== 'recovery' && (
          <li>
            <button onClick={() => choose('recovery')} type="button">
              Use a recovery code
            </button>
          </li>
        )}
        <li>
          <button onClick={onLogOut} type="button">
            Log out
          </button>
        </li>
      </ul>
    </div>
  )
}

/** Setting up two-factor: choose the app or email, set it up, save the recovery codes. */
function Setup({
  apiBase,
  email,
  next,
  onLogOut,
  required,
  settings,
}: {
  apiBase: string
  email: string
  next: string
  onLogOut: () => void
  /** Held at log-in until it's set up (no "Not now") */
  required: boolean
  settings: Settings
}) {
  const only = settings.app && !settings.email ? 'app' : !settings.app ? 'email' : null
  const [way, setWay] = useState<'app' | 'email' | null>(only)
  const [codes, setCodes] = useState<string[] | null>(null)
  const done = (recoveryCodes: string[] | null) =>
    recoveryCodes?.length ? setCodes(recoveryCodes) : window.location.assign(next)

  if (codes) {
    return (
      <RecoveryCodes
        codes={codes}
        doneLabel="Continue"
        onDone={() => window.location.assign(next)}
      />
    )
  }
  return (
    <div className={`${base}__stack`}>
      <h1 className={`${base}__heading`}>Set up two-factor log-in</h1>
      <p>
        {required
          ? 'Your account needs a second step at log-in. '
          : 'Add a second step to your log-in. '}
        As well as your password, you’ll enter a code each time you log in, so someone who learns
        your password still can’t get in.
      </p>
      {!way && (
        <div className={`${base}__ways`}>
          {settings.app && (
            <button className={`${base}__way`} onClick={() => setWay('app')} type="button">
              <strong>Authenticator app (recommended)</strong>
              <span>
                A free app on your phone, such as Google Authenticator, Microsoft Authenticator or
                1Password.
              </span>
            </button>
          )}
          {settings.email && (
            <button className={`${base}__way`} onClick={() => setWay('email')} type="button">
              <strong>Email</strong>
              <span>A code sent to {email} each time.</span>
            </button>
          )}
        </div>
      )}
      {way === 'app' && (
        <AppSetup
          apiBase={apiBase}
          email={email}
          onCancel={only ? undefined : () => setWay(null)}
          onDone={done}
          prove={required && settings.emailWorks}
        />
      )}
      {way === 'email' && (
        <EmailSetup
          apiBase={apiBase}
          email={email}
          onCancel={only ? undefined : () => setWay(null)}
          onDone={done}
        />
      )}
      <ul className={`${base}__links`}>
        {required ? (
          <li>
            <button onClick={onLogOut} type="button">
              Log out
            </button>
          </li>
        ) : (
          <li>
            <a href={next}>Not now</a>
          </li>
        )}
      </ul>
    </div>
  )
}

/** The code screen (./View.tsx): enter a code, or set two-factor up. */
export function TwoFactorPanel({
  email,
  loginPath,
  methods,
  next,
  settings,
  state,
}: {
  email: string
  loginPath: string
  methods: Methods
  next: string
  settings: Settings
  state: 'full' | 'setup' | 'verify'
}) {
  const apiBase = useApiBase()
  const logOut = async () => {
    await twoFactorCall(apiBase, 'log-out', {}).catch(() => null)
    window.location.assign(loginPath)
  }
  return (
    <div className={base}>
      {state === 'verify' ? (
        <Verify apiBase={apiBase} email={email} methods={methods} next={next} onLogOut={logOut} />
      ) : (
        <Setup
          apiBase={apiBase}
          email={email}
          next={next}
          onLogOut={logOut}
          required={state === 'setup'}
          settings={settings}
        />
      )}
    </div>
  )
}
