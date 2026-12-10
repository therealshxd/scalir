'use client'

import { Button, useAuth, useDocumentInfo, useFormFields, useFormModified } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

type Result = { ok: boolean; message: string } | null

const field: React.CSSProperties = {
  background: 'var(--theme-input-bg)',
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: 'var(--style-radius-s)',
  color: 'var(--theme-text)',
  marginBottom: 8,
  padding: '8px 10px',
  width: '100%',
}

const Note = ({ result, text }: { result?: Result; text?: string }) => (
  <p
    style={{
      color: result
        ? result.ok
          ? 'var(--theme-success-500)'
          : 'var(--theme-error-500)'
        : 'var(--theme-elevation-500)',
      margin: '4px 0 16px',
    }}
  >
    {result?.message ?? text}
  </p>
)

/**
 * The newsletter's sidebar: a test email to any address, sending to the list (now or later) and,
 * once sent, refreshing Resend's numbers (../endpoints.ts). Drafts save themselves as you type, so
 * everything works from the latest draft.
 */
export function SendPanel() {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const modified = useFormModified()
  const status = useFormFields(([fields]) => fields.sendStatus?.value as string | undefined)
  const subject = useFormFields(([fields]) => fields.subject?.value as string | undefined)
  // Their own address until they type another
  const [typed, setTyped] = useState<string | null>(null)
  const to = typed ?? user?.email ?? ''
  const [later, setLater] = useState('')
  const [count, setCount] = useState<number | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [result, setResult] = useState<Record<string, Result>>({})

  useEffect(() => {
    fetch('/api/subscribers?where[unsubscribed][not_equals]=true&limit=0&depth=0', {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCount(typeof data?.totalDocs === 'number' ? data.totalDocs : null))
      .catch(() => setCount(null))
  }, [])

  if (!id) return <Note text="Save the newsletter first, then test and send it here." />

  const act = async (action: 'test' | 'send' | 'stats', body: object = {}) => {
    setBusy(action)
    setResult((r) => ({ ...r, [action]: null }))
    try {
      const res = await fetch(`/api/newsletters/${id}/${action}`, {
        body: JSON.stringify(body),
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      })
      const data = (await res.json()) as Result
      setResult((r) => ({ ...r, [action]: data }))
      // Sending and numbers change the saved newsletter: show it as saved
      if (data?.ok && action !== 'test') window.setTimeout(() => window.location.reload(), 1200)
    } catch {
      setResult((r) => ({
        ...r,
        [action]: { message: 'Could not reach the website. Please try again.', ok: false },
      }))
    } finally {
      setBusy(null)
    }
  }

  if (status && status !== 'draft') {
    return (
      <div style={{ marginBottom: 'var(--base)' }}>
        <Button
          buttonStyle="secondary"
          disabled={busy !== null}
          onClick={() => act('stats')}
          size="small"
        >
          {busy === 'stats' ? 'Asking Resend…' : 'Refresh numbers'}
        </Button>
        <Note
          result={result.stats}
          text="Delivered, bounced, marked as spam and unsubscribed, from Resend. They can change for a few days after sending."
        />
      </div>
    )
  }

  const people =
    count === null ? 'everyone subscribed' : `${count} ${count === 1 ? 'person' : 'people'}`
  const send = () => {
    const when = later ? new Date(later) : null
    const question = when
      ? `Schedule "${subject ?? 'this newsletter'}" to go to ${people} on ${when.toLocaleString('en-GB')}? It can't be changed after this.`
      : `Send "${subject ?? 'this newsletter'}" to ${people} now? It can't be changed or stopped after this.`
    if (window.confirm(question)) void act('send', when ? { scheduledAt: when.toISOString() } : {})
  }

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <h4 style={{ margin: '0 0 8px' }}>Test</h4>
      <label htmlFor="newsletter-test-to" style={{ display: 'block', marginBottom: 4 }}>
        Send a test to
      </label>
      <input
        id="newsletter-test-to"
        onChange={(e) => setTyped(e.target.value)}
        style={field}
        type="email"
        value={to}
      />
      <Button
        buttonStyle="secondary"
        disabled={busy !== null || modified}
        onClick={() => act('test', { to })}
        size="small"
      >
        {busy === 'test' ? 'Sending…' : 'Send a test'}
      </Button>
      <Note result={result.test} text={modified ? 'Saving your changes…' : undefined} />

      <h4 style={{ margin: '8px 0 8px' }}>Send</h4>
      <p style={{ margin: '0 0 8px' }}>To {people} on the mailing list, through Resend.</p>
      <label htmlFor="newsletter-later" style={{ display: 'block', marginBottom: 4 }}>
        Send later (optional)
      </label>
      <input
        id="newsletter-later"
        onChange={(e) => setLater(e.target.value)}
        style={field}
        type="datetime-local"
        value={later}
      />
      <Button
        buttonStyle="primary"
        disabled={busy !== null || modified}
        onClick={send}
        size="small"
      >
        {busy === 'send' ? 'Sending…' : later ? 'Schedule' : 'Send to everyone subscribed'}
      </Button>
      <Note result={result.send} text="Check a test first: once sent, it can't be changed." />
    </div>
  )
}
