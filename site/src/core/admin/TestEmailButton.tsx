'use client'

import { Button, useFormModified } from '@payloadcms/ui'
import React, { useState } from 'react'

/** Email → Sending: sends a test email to the logged-in editor. */
const TestEmailButton: React.FC = () => {
  const modified = useFormModified()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null)

  const send = async () => {
    setBusy(true)
    setResult(null)
    try {
      const res = await fetch('/next/test-email', { method: 'POST', credentials: 'include' })
      setResult(await res.json())
    } catch {
      setResult({ ok: false, message: 'Could not reach the website. Please try again.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <Button buttonStyle="secondary" disabled={busy || modified} onClick={send} size="small">
        {busy ? 'Sending…' : 'Send a test email to me'}
      </Button>
      <p
        style={{
          color:
            result && !modified
              ? result.ok
                ? 'var(--theme-success-500)'
                : 'var(--theme-error-500)'
              : 'var(--theme-elevation-500)',
          marginTop: 6,
        }}
      >
        {modified
          ? 'Save your changes first, then send a test.'
          : (result?.message ?? 'Uses the saved settings.')}
      </p>
    </div>
  )
}

export default TestEmailButton
