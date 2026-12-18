'use client'

import { useAuth, useConfig, useDocumentInfo, useField } from '@payloadcms/ui'
import React, { useEffect, useRef, useState } from 'react'

// Users → Create: how the new admin gets in. "Email them a link to set their own password" is the
// default: Payload's password boxes are hidden and filled with a long random password nobody sees,
// and the server emails the link once the account is saved (./plugin.ts). "Type a password now" is
// Payload's own form, as before. Not on an existing account, and not on the first admin's sign-up.

const base = 'password-choice'

/** A password nobody will know or type: 32 random bytes as base64url */
const randomPassword = () => {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export const PasswordChoice: React.FC = () => {
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  const { config } = useConfig()
  const password = useField<string>({ path: 'password' })
  const confirm = useField<string>({ path: 'confirm-password' })
  const link = useField<boolean>({ path: 'passwordLink' })
  const [choice, setChoice] = useState<'link' | 'password'>('link')
  const [emailWorks, setEmailWorks] = useState<boolean | null>(null)
  const creating = !id && Boolean(user)

  // The latest setters, so the choice below runs only when the choice changes (kept up to date
  // after each render, before that effect, which comes after this one)
  const set = useRef({ confirm: confirm.setValue, link: link.setValue, password: password.setValue })
  useEffect(() => {
    set.current = { confirm: confirm.setValue, link: link.setValue, password: password.setValue }
  })

  useEffect(() => {
    if (!creating) return
    if (choice === 'link') {
      const made = randomPassword()
      set.current.password(made)
      set.current.confirm(made)
      set.current.link(true)
    } else {
      set.current.password('')
      set.current.confirm('')
      set.current.link(false)
    }
  }, [choice, creating])

  useEffect(() => {
    if (!creating) return
    const api = `${config.serverURL ?? ''}${config.routes.api}/${config.admin.user}`
    fetch(`${api}/password-link/status`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((answer: { emailWorks?: boolean } | null) => setEmailWorks(answer?.emailWorks ?? null))
      .catch(() => setEmailWorks(null))
  }, [config, creating])

  if (!creating) return null
  return (
    <fieldset className={`field-type ${base}`} style={{ border: 0, margin: '24px 0', padding: 0 }}>
      <legend className="field-label" style={{ marginBottom: 8 }}>
        How they get in
      </legend>
      <label style={{ alignItems: 'flex-start', display: 'flex', gap: 8, marginBottom: 6 }}>
        <input
          checked={choice === 'link'}
          name={`${base}-choice`}
          onChange={() => setChoice('link')}
          type="radio"
        />
        <span>
          <strong>Email them a link to set their own password</strong> (recommended)
        </span>
      </label>
      <label style={{ alignItems: 'flex-start', display: 'flex', gap: 8 }}>
        <input
          checked={choice === 'password'}
          name={`${base}-choice`}
          onChange={() => setChoice('password')}
          type="radio"
        />
        <span>Type a password now</span>
      </label>
      {choice === 'link' && (
        <>
          {/* Payload's own password boxes, filled in with a password nobody will know */}
          <style>{'.auth-fields__changing-password{display:none}'}</style>
          <p className="field-description" style={{ marginTop: 8 }}>
            {emailWorks === false
              ? 'This site can’t email them yet (Email → Sending), or sends every email to a test inbox. After saving, use “Send a link to set a password” on their account to copy the link and send it to them yourself.'
              : emailWorks
                ? 'Once you save, they get an email with a link to choose their own password. It works once, for 7 days. Nobody ever sees or sends a password.'
                : 'Once you save, a link to choose their own password is made for them. It works once, for 7 days. Nobody ever sees or sends a password.'}
          </p>
        </>
      )}
    </fieldset>
  )
}
