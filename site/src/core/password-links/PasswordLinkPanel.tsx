'use client'

import { Button, CopyToClipboard, useConfig, useDocumentInfo, useFormFields } from '@payloadcms/ui'
import React, { useState } from 'react'

// On an admin's account (full admins only): whether they were invited and haven't set a password,
// and "Send a link to set a password", for an invite that lapsed or someone locked out. The link is
// emailed where that reaches them, and shown to copy where it doesn't (./endpoints.ts).

type Answer = { days: number; link?: string; sent: boolean; to: string }

export const PasswordLinkPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const { config } = useConfig()
  const invitedAt = useFormFields(([fields]) => fields.invitedAt?.value as string | null | undefined)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!id) return null

  const send = async () => {
    setBusy(true)
    setError(null)
    try {
      const api = `${config.serverURL ?? ''}${config.routes.api}/${config.admin.user}`
      const res = await fetch(`${api}/${encodeURIComponent(String(id))}/password-link`, {
        credentials: 'include',
        method: 'POST',
      })
      const body = (await res.json().catch(() => ({}))) as Partial<Answer> & { error?: string }
      if (!res.ok) throw new Error(body.error || 'The link couldn’t be made. Try again.')
      setAnswer(body as Answer)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The link couldn’t be made. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const lasts = (days: number) => (days === 1 ? '1 day' : `${days} days`)
  return (
    <div className="field-type password-link-panel" style={{ marginBottom: 24 }}>
      <p className="field-label">Password</p>
      {invitedAt && (
        <p className="field-description">
          Invited on {new Date(invitedAt).toLocaleDateString()}, waiting to set a password.
        </p>
      )}
      <Button buttonStyle="secondary" disabled={busy} onClick={send} size="small">
        {busy ? 'Making a link…' : 'Send a link to set a password'}
      </Button>
      <p className="field-description">
        A new link stops any earlier one working. They choose the password; nobody sends one.
      </p>
      {error && (
        <p role="alert" style={{ color: 'var(--theme-error-500)' }}>
          {error}
        </p>
      )}
      {answer && (
        <div aria-live="polite">
          {answer.sent ? (
            <p>
              Sent to {answer.to}. It works once, for {lasts(answer.days)}.
            </p>
          ) : (
            <>
              <p>
                This site can’t email {answer.to} directly, so copy this link and send it to them
                yourself. It works once, for {lasts(answer.days)}.
              </p>
              <div style={{ alignItems: 'center', display: 'flex', gap: 8 }}>
                <input
                  aria-label="The link to set a password"
                  readOnly
                  style={{ flex: 1, minWidth: 0 }}
                  value={answer.link}
                />
                <CopyToClipboard value={answer.link} />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
