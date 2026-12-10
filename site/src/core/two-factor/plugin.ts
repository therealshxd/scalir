import type { CollectionConfig, CollectionSlug, Plugin } from 'payload'

import { nobody } from '../access'
import { twoFactorEndpoints } from './endpoints'
import { dropHeldLogins, holdLogin, TWO_FACTOR } from './logins'
import { sidOf } from './token'

/**
 * How long an admin stays logged in: 7 days (Shad, 3 December 2026: Payload's own 2 hours kept
 * logging admins out while they worked in other tabs). The log-in token, its cookie and its
 * session all last this long. A log-in waiting for its two-factor code still lapses after 15 minutes (./logins.ts),
 * and logging out ends it at once. A site can set its own `auth.tokenExpiration` instead.
 */
export const ADMIN_LOGIN_SECONDS = 7 * 24 * 60 * 60

const authOf = (users: CollectionConfig) => (typeof users.auth === 'object' ? users.auth : {})

/**
 * Each admin's two-factor record: their app secret (encrypted), whether email codes are on, the
 * recovery codes and emailed code (as keyed hashes), log-ins held for their code, and the
 * wrong-code count. Hidden, and closed to the API and the admin: only the two-factor endpoints
 * read or write it.
 */
const twoFactorCollection = (adminSlug: CollectionSlug): CollectionConfig => ({
  slug: TWO_FACTOR,
  access: { create: nobody, delete: nobody, read: nobody, update: nobody },
  admin: { hidden: true },
  fields: [
    {
      name: 'user',
      type: 'relationship',
      index: true,
      relationTo: adminSlug,
      required: true,
      unique: true,
    },
    { name: 'appSecret', type: 'text' },
    { name: 'appPendingSecret', type: 'text' },
    { name: 'appLastStep', type: 'number' },
    { name: 'emailOn', type: 'checkbox' },
    { name: 'emailCode', type: 'text' },
    { name: 'emailCodeExpiresAt', type: 'date' },
    { name: 'emailCodeSentAt', type: 'date' },
    { name: 'emailFailedAt', type: 'date' },
    { name: 'recoveryCodes', type: 'json' },
    { name: 'held', type: 'json' },
    { name: 'wrongCodes', type: 'number' },
    { name: 'lockedUntil', type: 'date' },
  ],
  graphQL: false,
  labels: { plural: 'Two-factor records', singular: 'Two-factor record' },
})

/**
 * The admins' collection with two-factor: sessions on, log-ins lasting ADMIN_LOGIN_SECONDS, held
 * until their code, endpoints, account panel.
 */
export const withTwoFactor = (users: CollectionConfig): CollectionConfig => ({
  ...users,
  auth: {
    ...authOf(users),
    tokenExpiration: authOf(users).tokenExpiration ?? ADMIN_LOGIN_SECONDS,
    useSessions: true,
  },
  endpoints: [...(Array.isArray(users.endpoints) ? users.endpoints : []), ...twoFactorEndpoints],
  fields: [
    ...users.fields,
    {
      name: 'twoFactor',
      type: 'ui',
      admin: { components: { Field: '@/core/two-factor/AccountField#TwoFactorAccountField' } },
    },
  ],
  hooks: {
    ...users.hooks,
    afterLogin: [
      ...(users.hooks?.afterLogin ?? []),
      async ({ req, token, user }) => {
        // Payload has already put the admin on req. Until it's known the log-in needs no code,
        // nothing else in this request (another operation in the same GraphQL request) counts
        // as them, even if holding it fails
        const admin = req.user
        req.user = null
        if (!(await holdLogin({ req, sid: sidOf(token), user }))) req.user = admin
        return user
      },
    ],
    // A new password ends log-ins still waiting for their code (a reset keeps only its own), so
    // one started with the old password can't be finished
    afterOperation: [
      ...(users.hooks?.afterOperation ?? []),
      async ({ args, operation, req, result }) => {
        if (operation === 'resetPassword') {
          const { token, user } = (result ?? {}) as {
            token?: string
            user?: { id?: number | string }
          }
          if (user?.id) await dropHeldLogins(req.payload, user.id, token ? sidOf(token) : null, req)
        }
        const changed = (args as { data?: { password?: unknown } } | undefined)?.data?.password
        if (changed && (operation === 'updateByID' || operation === 'update')) {
          const docs =
            operation === 'update'
              ? ((result as { docs?: { id: number | string }[] })?.docs ?? [])
              : [result as { id: number | string }]
          for (const doc of docs) if (doc?.id) await dropHeldLogins(req.payload, doc.id, null, req)
        }
        return result
      },
    ],
    // Before the admin goes, so their record's required link to them doesn't stop the delete
    beforeDelete: [
      ...(users.hooks?.beforeDelete ?? []),
      async ({ id, req }) => {
        await req.payload.delete({
          collection: TWO_FACTOR,
          overrideAccess: true,
          req,
          where: { user: { equals: id } },
        })
      },
    ],
  },
})

/**
 * Two-factor log-in for the admin (./logins.ts): the record collection, the admins' collection
 * wired up, the code screen at /admin/two-factor, a check on the log-in page that sends a log-in
 * waiting for its code there, and a dashboard notice for admins without it.
 */
export const twoFactorPlugin = (): Plugin => (config) => {
  const adminSlug = (config.admin?.user ?? 'users') as CollectionSlug
  const components = config.admin?.components ?? {}
  return {
    ...config,
    admin: {
      ...config.admin,
      components: {
        ...components,
        beforeDashboard: [
          ...(components.beforeDashboard ?? []),
          '@/core/two-factor/Notice#TwoFactorNotice',
        ],
        beforeLogin: [
          ...(components.beforeLogin ?? []),
          '@/core/two-factor/LoginCheck#TwoFactorLoginCheck',
        ],
        views: {
          ...components.views,
          twoFactor: {
            Component: '@/core/two-factor/View#TwoFactorView',
            exact: true,
            path: '/two-factor',
          },
        },
      },
    },
    collections: [
      ...(config.collections ?? []).map((c) => (c.slug === adminSlug ? withTwoFactor(c) : c)),
      twoFactorCollection(adminSlug),
    ],
  }
}
