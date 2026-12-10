import { headers } from 'next/headers'
import Link from 'next/link'
import type { ServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'
import React from 'react'

import { isAdmin } from '../access'
import { getRecord, getSettings, hasMethod } from './logins'

/**
 * On the dashboard, for an admin without two-factor: set it up. (While it's required they set it
 * up at their next log-in anyway; this reaches those already logged in when it was switched on.)
 */
export async function TwoFactorNotice({ payload }: ServerProps) {
  const { user } = await payload.auth({ headers: await headers() })
  if (!isAdmin(user)) return null
  if (hasMethod(await getRecord(payload, user.id))) return null
  const settings = await getSettings(payload)
  const href = formatAdminURL({ adminRoute: payload.config.routes.admin, path: '/two-factor' })
  return (
    <div className="two-factor-notice">
      <p>
        <strong>Two-factor log-in isn’t set up on your account.</strong>{' '}
        {settings.required
          ? 'You’ll be asked to set it up when you next log in, or do it now: it takes a minute.'
          : 'It keeps the admin safe even if someone learns your password.'}
      </p>
      <Link className="btn btn--style-primary btn--size-small" href={href}>
        Set it up
      </Link>
    </div>
  )
}
