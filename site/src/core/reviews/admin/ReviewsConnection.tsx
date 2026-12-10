'use client'

import { Button, useFormModified } from '@payloadcms/ui'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import { RESULT_PARAM, ROUTES } from '../constants'

// Site settings → Features → Google reviews: connect by signing in with Google
// (/next/google-reviews/connect), choose the business profile, refresh now, disconnect. Shows the
// address Shad Digital's OAuth client must list for this site.

type Status = {
  hasClient: boolean
  redirectUri: string
  account: string | null
  readable: boolean
  profiles: { name: string; title: string }[]
  profile: string | null
  profileTitle: string | null
  averageRating: number | null
  totalReviewCount: number | null
  syncedAt: string | null
  checkedAt: string | null
  error: string | null
  stored: number
  shown: number
}

type Note = { ok: boolean; message: string }

/** What the way back from Google says (?googleReviews=…), in words */
const RESULTS: Record<string, Note> = {
  connected: { ok: true, message: 'Connected, and the reviews are in.' },
  choose: { ok: true, message: 'Connected. Choose the business profile to show reviews from.' },
  none: {
    ok: false,
    message:
      'Connected, but this Google account doesn’t own or manage a business profile. Connect again with the account that does.',
  },
  profiles: { ok: false, message: 'Connected, but Google wouldn’t list the business profiles.' },
  refresh: { ok: false, message: 'Connected, but bringing the reviews in failed.' },
  denied: { ok: false, message: 'Google sign-in was cancelled, so nothing changed.' },
  scopes: {
    ok: false,
    message: 'The permission to see the business profile is needed: connect again and tick it.',
  },
  state: { ok: false, message: 'The sign-in took too long or was interrupted. Connect again.' },
  setup: { ok: false, message: 'Enter the client ID and secret and save first.' },
  client: {
    ok: false,
    message:
      'Google doesn’t recognise the client ID and secret. Check them against Shad Digital’s Google Cloud project, save, and connect again.',
  },
  failed: { ok: false, message: 'Connecting failed. Try again.' },
}

const colour = (ok: boolean | null) =>
  ok === null
    ? 'var(--theme-elevation-500)'
    : ok
      ? 'var(--theme-success-500)'
      : 'var(--theme-error-500)'

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', {
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : null

const post = async (path: string, body: object = {}): Promise<Note> => {
  try {
    const res = await fetch(`${ROUTES}/${path}`, {
      body: JSON.stringify(body),
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    })
    return (await res.json()) as Note
  } catch {
    return { ok: false, message: 'Could not reach the website. Please try again.' }
  }
}

export const ReviewsConnection: React.FC = () => {
  const modified = useFormModified()
  const params = useSearchParams()
  const [status, setStatus] = useState<Status | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'sync' | 'disconnect' | 'profile' | null>(null)
  const [note, setNote] = useState<Note | null>(RESULTS[params.get(RESULT_PARAM) ?? ''] ?? null)
  const [choice, setChoice] = useState('')

  // Read again after each action (the number goes up)
  const [loads, setLoads] = useState(0)
  useEffect(() => {
    let current = true
    fetch(`${ROUTES}/status`, { cache: 'no-store', credentials: 'include' })
      .then(async (res) => {
        if (!current) return
        if (res.ok) {
          setStatus((await res.json()) as Status)
          setLoadError(null)
        } else {
          setLoadError(
            res.status === 401
              ? 'Your log-in has ended: reload the page and log in again.'
              : 'Couldn’t load the Google connection. Reload the page to try again.',
          )
        }
      })
      .catch(() => {
        if (current) setLoadError('Could not reach the website. Reload the page to try again.')
      })
    return () => {
      current = false
    }
  }, [loads])

  // Shown once: a reload or save afterwards doesn't repeat it
  useEffect(() => {
    if (!params.get(RESULT_PARAM)) return
    const url = new URL(window.location.href)
    url.searchParams.delete(RESULT_PARAM)
    window.history.replaceState(window.history.state, '', url)
  }, [params])

  const run = async (kind: 'sync' | 'disconnect' | 'profile', path: string, body?: object) => {
    setBusy(kind)
    setNote(null)
    setNote(await post(path, body))
    setLoads((n) => n + 1)
    setBusy(null)
  }

  const disconnect = () => {
    if (
      window.confirm(
        'Disconnect Google? The site stops showing Google reviews and deletes its copies of them. (Other sites signed in with the same Google account stay connected.)',
      )
    ) {
      void run('disconnect', 'disconnect')
    }
  }

  if (!status) {
    return (
      <p style={{ color: colour(loadError ? false : null) }}>
        {loadError ?? 'Loading the Google connection…'}
      </p>
    )
  }

  const connected = !!status.account
  const chooseProfile = connected && status.profiles.length > 1
  const blocked = modified || !!busy

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      <p style={{ marginBottom: 8 }}>
        {connected
          ? `Connected as ${status.account}${status.profileTitle ? `, showing reviews of ${status.profileTitle}` : ''}.`
          : 'Not connected.'}
        {status.syncedAt &&
          ` Last refreshed ${when(status.syncedAt)}: ${status.stored} ${status.stored === 1 ? 'review' : 'reviews'}, ${status.shown} shown on the site.`}
        {status.averageRating !== null &&
          status.totalReviewCount !== null &&
          ` Google’s rating: ${status.averageRating.toFixed(1)} from ${status.totalReviewCount} reviews.`}
      </p>
      {connected && !status.readable && (
        <p style={{ color: colour(false), marginBottom: 8 }}>
          The saved sign-in can’t be read here (the site’s secret is different, as on a staging
          copy). Connect again.
        </p>
      )}
      {status.error && (
        <p style={{ color: colour(false), marginBottom: 8 }}>
          {status.checkedAt ? `At ${when(status.checkedAt)}: ` : ''}
          {status.error}
        </p>
      )}

      {connected && status.readable && !status.profiles.length && !status.error && (
        <p style={{ color: colour(false), marginBottom: 8 }}>
          This Google account doesn’t own or manage a business profile. Connect again with the
          account that does.
        </p>
      )}

      {chooseProfile && (
        <div
          style={{
            alignItems: 'center',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 8,
          }}
        >
          <label htmlFor="google-reviews-profile">Business profile</label>
          <select
            id="google-reviews-profile"
            onChange={(e) => setChoice(e.target.value)}
            value={choice || status.profile || ''}
          >
            {!status.profile && <option value="">Choose…</option>}
            {status.profiles.map((p) => (
              <option key={p.name} value={p.name}>
                {p.title}
              </option>
            ))}
          </select>
          <Button
            buttonStyle="secondary"
            disabled={blocked || !choice || choice === status.profile}
            onClick={() => void run('profile', 'profile', { profile: choice })}
            size="small"
          >
            {busy === 'profile' ? 'Saving…' : 'Show this one’s reviews'}
          </Button>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <Button
          buttonStyle={connected ? 'secondary' : 'primary'}
          disabled={blocked || !status.hasClient}
          el="anchor"
          size="small"
          url={`${ROUTES}/connect`}
        >
          {connected ? 'Connect again' : 'Connect with Google'}
        </Button>
        {connected && (
          <>
            <Button
              buttonStyle="secondary"
              disabled={blocked || !status.profile}
              onClick={() => void run('sync', 'sync')}
              size="small"
            >
              {busy === 'sync' ? 'Refreshing…' : 'Refresh now'}
            </Button>
            <Button buttonStyle="secondary" disabled={blocked} onClick={disconnect} size="small">
              {busy === 'disconnect' ? 'Disconnecting…' : 'Disconnect'}
            </Button>
          </>
        )}
      </div>

      <p style={{ color: colour(modified ? null : (note?.ok ?? null)), marginTop: 6 }}>
        {modified
          ? 'Save your changes first.'
          : (note?.message ??
            (status.hasClient
              ? 'Sign in with the Google account that owns or manages the business profile. The site only reads the profile and its reviews.'
              : 'Enter the client ID and secret, save, then connect with Google.'))}
      </p>
      {connected && (
        <p style={{ color: colour(null), marginTop: 6 }}>
          Choose which reviews show under{' '}
          <Link href="/admin/collections/google-reviews">Google reviews</Link>.
        </p>
      )}
      <p style={{ color: colour(null), marginTop: 6 }}>
        Shad Digital’s OAuth client must list this address under Authorised redirect URIs:{' '}
        <code>{status.redirectUri}</code>
      </p>
    </div>
  )
}
