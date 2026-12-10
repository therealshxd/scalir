'use client'

import { Button } from '@payloadcms/ui'
import React, { useState } from 'react'

import { site } from '@/site.config'

import { hasModule } from '../modules'

type Report = {
  message?: string
  ok?: boolean
  summary?: {
    keptUnsubscribed: number
    newSubscribed: number
    newUnsubscribed: number
    unchanged: number
    unsubscribing: number
    updated: number
  }
  refused?: { line: number; reason: string }[]
  notes?: { line: number; reason: string }[]
  failed?: { line: number; reason: string }[]
  saved?: number
  resend?: string
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

const Lines = ({ items, title }: { items?: { line: number; reason: string }[]; title: string }) =>
  items?.length ? (
    <details style={{ marginTop: 8 }}>
      <summary>
        {title} ({items.length})
      </summary>
      <ul style={{ margin: '6px 0 0 18px' }}>
        {items.slice(0, 100).map((r) => (
          <li key={`${r.line}-${r.reason}`}>
            Row {r.line}: {r.reason}
          </li>
        ))}
        {items.length > 100 && <li>…and {items.length - 100} more</li>}
      </ul>
    </details>
  ) : null

/**
 * Subscribers → "Import from a spreadsheet": check a CSV (First Name, Last Name, Email, Mobile
 * Number, Status), see what it would change, confirm consent for new subscribed people, then
 * import (../mailing-list/importCsv.ts). With the newsletters module, also "Copy everyone to
 * Resend" (../newsletters/syncAll.ts).
 */
export function ImportPanel() {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [check, setCheck] = useState<Report | null>(null)
  const [done, setDone] = useState<Report | null>(null)
  const [sync, setSync] = useState<Report | null>(null)

  const send = async (mode: 'check' | 'import') => {
    if (!file) return
    setBusy(mode)
    const form = new FormData()
    form.set('file', file)
    form.set('mode', mode)
    if (confirmed) form.set('confirmed', 'yes')
    try {
      const res = await fetch('/api/subscribers/import', {
        body: form,
        credentials: 'include',
        method: 'POST',
      })
      const report = (await res.json()) as Report
      if (mode === 'check') setCheck(report)
      else setDone(report)
    } catch {
      const report = { message: 'Could not reach the website. Please try again.' }
      if (mode === 'check') setCheck(report)
      else setDone(report)
    } finally {
      setBusy(null)
    }
  }

  const copyAll = async () => {
    setBusy('sync')
    try {
      const res = await fetch('/api/subscribers/resend-sync', {
        credentials: 'include',
        method: 'POST',
      })
      setSync((await res.json()) as Report)
    } catch {
      setSync({ message: 'Could not reach the website. Please try again.' })
    } finally {
      setBusy(null)
    }
  }

  const s = check?.summary
  const people = s ? s.newSubscribed + s.newUnsubscribed + s.updated : 0

  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
        <Button buttonStyle="secondary" onClick={() => setOpen(!open)} size="medium">
          Import from a spreadsheet
        </Button>
        {hasModule('newsletters') && (
          <Button buttonStyle="secondary" disabled={busy !== null} onClick={copyAll} size="medium">
            {busy === 'sync' ? 'Copying…' : 'Copy everyone to Resend'}
          </Button>
        )}
      </div>
      {sync?.message && <p style={{ marginTop: 8 }}>{sync.message}</p>}

      {open && (
        <div
          style={{
            border: '1px solid var(--theme-elevation-150)',
            borderRadius: 'var(--style-radius-m)',
            marginTop: '1rem',
            maxWidth: 720,
            padding: '1rem 1.25rem',
          }}
        >
          <p style={{ marginTop: 0 }}>
            Save the spreadsheet as CSV with these headings in the first row: <b>First Name</b>,{' '}
            <b>Last Name</b>, <b>Email</b>, <b>Mobile Number</b> and <b>Status</b> (Subscribed or
            Unsubscribed). Check it first: nothing changes until you import.
          </p>
          <input
            accept=".csv,text/csv"
            aria-label="Spreadsheet saved as CSV"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null)
              setCheck(null)
              setDone(null)
              setConfirmed(false)
            }}
            type="file"
          />
          <div style={{ marginTop: 12 }}>
            <Button
              buttonStyle="secondary"
              disabled={!file || busy !== null}
              onClick={() => send('check')}
              size="small"
            >
              {busy === 'check' ? 'Checking…' : 'Check the file'}
            </Button>
          </div>

          {check && !s && <p style={{ color: 'var(--theme-error-500)' }}>{check.message}</p>}
          {s && !done && (
            <div style={{ marginTop: 12 }}>
              <ul style={{ margin: '0 0 0 18px' }}>
                <li>{plural(s.newSubscribed, 'new subscriber')}</li>
                {s.newUnsubscribed > 0 && (
                  <li>
                    {plural(s.newUnsubscribed, 'new person', 'new people')} added as unsubscribed,
                    so they’re never emailed
                  </li>
                )}
                {s.updated > 0 && (
                  <li>
                    {plural(s.updated, 'person', 'people')} already on the list get missing details
                    {s.unsubscribing > 0 && `, ${s.unsubscribing} of them unsubscribed`}
                  </li>
                )}
                {s.keptUnsubscribed > 0 && (
                  <li>
                    {plural(s.keptUnsubscribed, 'person', 'people')} marked Subscribed stay
                    unsubscribed, as they unsubscribed before
                  </li>
                )}
                {s.unchanged > 0 && (
                  <li>
                    {plural(s.unchanged, 'person', 'people')} already on the list as in the file
                  </li>
                )}
              </ul>
              <Lines items={check.refused} title="Rows left out" />
              <Lines items={check.notes} title="Notes" />
              {s.newSubscribed > 0 && (
                <label style={{ alignItems: 'flex-start', display: 'flex', gap: 8, marginTop: 12 }}>
                  <input
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    style={{ marginTop: 4 }}
                    type="checkbox"
                  />
                  <span>
                    Everyone marked Subscribed agreed to hear from {site.name} by email.
                    This is saved on each of them, with the file’s name, today’s date and your
                    email, as the record of their consent.
                  </span>
                </label>
              )}
              <div style={{ marginTop: 12 }}>
                <Button
                  buttonStyle="primary"
                  disabled={!people || busy !== null || (s.newSubscribed > 0 && !confirmed)}
                  onClick={() => send('import')}
                  size="small"
                >
                  {busy === 'import'
                    ? 'Importing…'
                    : `Import ${plural(people, 'person', 'people')}`}
                </Button>
              </div>
            </div>
          )}
          {done && (
            <div style={{ marginTop: 12 }}>
              <p style={{ color: done.ok ? 'var(--theme-success-500)' : 'var(--theme-error-500)' }}>
                {done.ok
                  ? `Done: ${plural(done.saved ?? 0, 'person', 'people')} saved.`
                  : done.message}
              </p>
              {done.resend && <p>{done.resend}</p>}
              <Lines items={done.failed} title="Couldn’t be saved" />
              {done.ok && (
                <Button
                  buttonStyle="secondary"
                  onClick={() => window.location.reload()}
                  size="small"
                >
                  Show the list
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
