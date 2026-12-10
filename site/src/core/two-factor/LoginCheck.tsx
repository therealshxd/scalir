import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { whoIs } from './logins'

/**
 * On the admin's log-in page (beforeLogin): a log-in held for its code is logged out to Payload,
 * so after the password the admin lands here; send them on to the code screen.
 */
export async function TwoFactorLoginCheck({ payload, searchParams }: ServerProps) {
  const login = await whoIs(payload, await headers(), null)
  if (login.kind === 'verify' || login.kind === 'setup') {
    const redirectTo = searchParams?.redirect
    const query =
      typeof redirectTo === 'string' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''
    redirect(
      `${formatAdminURL({ adminRoute: payload.config.routes.admin, path: '/two-factor' })}${query}`,
    )
  }
  return null
}
