'use client'

import { Button, useAuth, useDocumentInfo } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

import { type AppStart, twoFactorCall, type Status } from './api'
import {
  AppSetup,
  ConfirmWithCode,
  EmailSetup,
  ErrorText,
  RecoveryCodes,
  useApiBase,
} from './Panel'

const base = 'two-factor-account'

/** The admin's own status, loaded from the two-factor endpoints; `load` loads it again. */
function useStatus(apiBase: string) {
  const [status, setStatus] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loads, setLoads] = useState(0)
  useEffect(() => {
    let current = true
    twoFactorCall<Status>(apiBase, 'status').then(
      (next) => {
        if (!current) return
        setStatus(next)
        setError(null)
      },
      (err: Error) => {
        if (current) setError(err.message)
      },
    )
    return () => {
      current = false
    }
  }, [apiBase, loads])
  const load = useCallback(() => setLoads((n) => n + 1), [])
  return { error, load, status }
}

/** A load that failed: what went wrong, and another go. */
const LoadError = ({ error, retry }: { error: string; retry: () => void }) => (
  <div className={`${base}__body`}>
    <ErrorText error={error} />
    <div>
      <Button buttonStyle="secondary" onClick={retry} size="small">
        Try again
      </Button>
    </div>
  </div>
)

type Mode = 'app' | 'codes' | 'email' | 'move-app' | 'off-app' | 'off-email' | null

/**
 * On your own account: what's on, set up another way, move the app to a new phone, turn a way
 * off, new recovery codes.
 */
function Own({ apiBase }: { apiBase: string }) {
  const { error, load, status } = useStatus(apiBase)
  const [mode, setMode] = useState<Mode>(null)
  const [moving, setMoving] = useState<AppStart | null>(null)
  const [codes, setCodes] = useState<string[] | null>(null)

  if (error) return <LoadError error={error} retry={() => load()} />
  if (!status) return <p>Loading…</p>
  if (codes) {
    return (
      <RecoveryCodes
        codes={codes}
        doneLabel="Done"
        onDone={() => {
          setCodes(null)
          load()
        }}
      />
    )
  }

  const { methods, settings } = status
  const cancel = () => {
    setMode(null)
    setMoving(null)
  }
  const finish = (recoveryCodes: string[] | null) => {
    cancel()
    if (recoveryCodes?.length) setCodes(recoveryCodes)
    load()
  }
  const confirmProps = { apiBase, email: status.email, methods, onCancel: cancel }

  if (mode === 'app') {
    return <AppSetup apiBase={apiBase} email={status.email} onCancel={cancel} onDone={finish} />
  }
  if (mode === 'move-app' && moving) {
    return (
      <AppSetup
        apiBase={apiBase}
        email={status.email}
        onCancel={cancel}
        onDone={finish}
        started={moving}
      />
    )
  }
  if (mode === 'move-app') {
    return (
      <ConfirmWithCode
        {...confirmProps}
        busyLabel="Checking…"
        label="Continue"
        onConfirm={async (using, code) => {
          setMoving(await twoFactorCall<AppStart>(apiBase, 'app/start', { code, using }))
        }}
      />
    )
  }
  if (mode === 'email') {
    return <EmailSetup apiBase={apiBase} email={status.email} onCancel={cancel} onDone={finish} />
  }
  if (mode === 'off-app' || mode === 'off-email') {
    return (
      <ConfirmWithCode
        {...confirmProps}
        busyLabel="Turning off…"
        label="Turn off"
        onConfirm={async (using, code) => {
          await twoFactorCall(apiBase, 'off', {
            code,
            method: mode === 'off-app' ? 'app' : 'email',
            using,
          })
          cancel()
          load()
        }}
      />
    )
  }
  if (mode === 'codes') {
    return (
      <ConfirmWithCode
        {...confirmProps}
        busyLabel="Making codes…"
        label="Make new codes"
        onConfirm={async (using, code) => {
          const result = await twoFactorCall<{ recoveryCodes: string[] }>(
            apiBase,
            'recovery-codes',
            { code, using },
          )
          cancel()
          setCodes(result.recoveryCodes)
        }}
      />
    )
  }

  const count = Number(methods.app) + Number(methods.email)
  const lastOne = settings.required && count === 1
  return (
    <div className={`${base}__body`}>
      <p className={`${base}__intro`}>
        {count
          ? 'After your password, you enter a code from one of these.'
          : 'Not set up yet. With it, you enter a code after your password, so someone who learns your password still can’t get in.'}
      </p>
      <ul className={`${base}__ways`}>
        <li>
          <span>
            <strong>Authenticator app</strong> {methods.app ? 'On' : 'Off'}
          </span>
          {methods.app ? (
            <span className={`${base}__buttons`}>
              {settings.app && (
                <Button buttonStyle="secondary" onClick={() => setMode('move-app')} size="small">
                  Move to a new phone
                </Button>
              )}
              {!lastOne && (
                <Button buttonStyle="secondary" onClick={() => setMode('off-app')} size="small">
                  Turn off
                </Button>
              )}
            </span>
          ) : (
            settings.app && (
              <Button onClick={() => setMode('app')} size="small">
                Set up
              </Button>
            )
          )}
        </li>
        <li>
          <span>
            <strong>Email codes</strong> {methods.email ? `On, to ${status.email}` : 'Off'}
          </span>
          {methods.email
            ? !lastOne && (
                <Button buttonStyle="secondary" onClick={() => setMode('off-email')} size="small">
                  Turn off
                </Button>
              )
            : settings.email && (
                <Button onClick={() => setMode('email')} size="small">
                  Set up
                </Button>
              )}
        </li>
        {count > 0 && (
          <li>
            <span>
              <strong>Recovery codes</strong> {status.recoveryLeft} left
            </span>
            <Button buttonStyle="secondary" onClick={() => setMode('codes')} size="small">
              Make new ones
            </Button>
          </li>
        )}
      </ul>
      {lastOne && (
        <p className={`${base}__note`}>
          Every admin needs two-factor here, so your only way can’t be turned off until you set up
          another.
        </p>
      )}
    </div>
  )
}

/** On another admin's account: reset their two-factor if they've lost every way to get a code. */
function Other({ apiBase, userId }: { apiBase: string; userId: number | string }) {
  const { error, load, status } = useStatus(apiBase)
  const [mode, setMode] = useState<'confirm' | 'done' | null>(null)

  if (error) return <LoadError error={error} retry={() => load()} />
  if (mode === 'done') {
    return <p>Reset. They’ll set two-factor up again when they next log in.</p>
  }
  if (mode === 'confirm' && status) {
    return (
      <ConfirmWithCode
        apiBase={apiBase}
        busyLabel="Resetting…"
        email={status.email}
        label="Reset their two-factor"
        methods={status.methods}
        onCancel={() => setMode(null)}
        onConfirm={async (using, code) => {
          await twoFactorCall(apiBase, 'reset', { code, user: userId, using })
          setMode('done')
        }}
      />
    )
  }
  // Resetting another admin's is for full admins only (site.fullAdminRole): the server refuses it
  if (status && status.canReset === false)
    return (
      <div className={`${base}__body`}>
        <p className={`${base}__intro`}>
          Only a full admin can reset another admin’s two-factor. Ask one if they’ve lost their
          phone and their recovery codes.
        </p>
      </div>
    )
  const ready = status && (status.methods.app || status.methods.email)
  return (
    <div className={`${base}__body`}>
      <p className={`${base}__intro`}>
        Each admin sets up their own two-factor from their account page. If they’ve lost their phone
        and their recovery codes, reset it here and they’ll set it up again when they next log in.
        {status && !ready && ' Set up two-factor on your own account first.'}
      </p>
      <div>
        <Button
          buttonStyle="secondary"
          disabled={!ready}
          onClick={() => setMode('confirm')}
          size="small"
        >
          Reset their two-factor
        </Button>
      </div>
    </div>
  )
}

/** Users → an admin's page: their two-factor log-in. */
export function TwoFactorAccountField() {
  const { user } = useAuth()
  const { id } = useDocumentInfo()
  const apiBase = useApiBase()
  // A new admin being added has nothing to show yet
  if (id == null || !user) return null
  return (
    <div className={base}>
      <h3 className={`${base}__title`}>Two-factor log-in</h3>
      {String(user.id) === String(id) ? (
        <Own apiBase={apiBase} />
      ) : (
        <Other apiBase={apiBase} userId={id} />
      )}
    </div>
  )
}
