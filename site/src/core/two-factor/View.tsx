import { Logo } from '@payloadcms/next/rsc'
import { MinimalTemplate } from '@payloadcms/next/templates'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { formatAdminURL, getSafeRedirect } from 'payload/shared'
import React from 'react'

import { getSettings, hasMethod, methodsOf, releaseLogin, whoIs } from './logins'
import { TwoFactorPanel } from './Panel'

/**
 * /admin/two-factor: after the password, the code (or setting two-factor up, when it's required
 * and the admin has none yet), then on to where they were going. A fully logged-in admin without
 * two-factor can set it up here too. Payload leaves custom views open, so this checks for itself.
 */
export async function TwoFactorView({
  initPageResult,
  params,
  searchParams,
}: AdminViewServerProps) {
  const { locale, permissions, req } = initPageResult
  const { payload } = req
  const adminRoute = payload.config.routes.admin
  const redirectTo = searchParams?.redirect
  const next = getSafeRedirect({
    fallbackTo: adminRoute,
    redirectTo: (Array.isArray(redirectTo) ? redirectTo[0] : redirectTo) ?? '',
  })
  const loginPath = formatAdminURL({ adminRoute, path: '/login' })

  const login = await whoIs(payload, req.headers, req.user, req)
  if (login.kind === 'none') redirect(loginPath)
  if (login.kind === 'full' && hasMethod(login.record)) redirect(next)
  const settings = await getSettings(payload, req)
  // Held for set-up, but no longer required to (switched off since the password): let them in
  if (login.kind === 'setup' && !settings.required) {
    await releaseLogin(payload, login.record, login.token, req)
    redirect(next)
  }

  return (
    <MinimalTemplate className="two-factor-view">
      <div className="two-factor-view__brand">
        <Logo
          i18n={req.i18n}
          locale={locale}
          params={params}
          payload={payload}
          permissions={permissions}
          searchParams={searchParams}
          user={req.user ?? undefined}
        />
      </div>
      <TwoFactorPanel
        email={login.email}
        loginPath={loginPath}
        methods={methodsOf(login.record)}
        next={next}
        settings={settings}
        state={login.kind}
      />
    </MinimalTemplate>
  )
}
