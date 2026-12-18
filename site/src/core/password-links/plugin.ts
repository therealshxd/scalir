import crypto from 'crypto'
import type {
  CollectionConfig,
  CollectionSlug,
  FieldAccess,
  Payload,
  PayloadRequest,
  Plugin,
} from 'payload'

import { isFullAdmin } from '../access'
import { passwordLinkEndpoints } from './endpoints'
import { emailPasswordLink, INVITE_DAYS, issuePasswordLink } from './links'

// Links to set a password, on the admins' collection (./links.ts). On Users → Create, "Email them a
// link to set their own password" is the default (./PasswordChoice.tsx); the account then shows
// "Invited, waiting to set a password" until they do, and "Send a link to set a password" for a
// new link at any time (./PasswordLinkPanel.tsx).

const INVITE = 'passwordLinkInvite'
const TYPED = 'passwordLinkTyped'

/** No longer waiting to set a password; a failure is logged, never thrown */
async function clearInvite(
  payload: Payload,
  collection: CollectionSlug,
  id: number | string,
  req?: Partial<PayloadRequest>,
) {
  try {
    await payload.db.updateOne({ collection, data: { invitedAt: null }, id, req })
  } catch (err) {
    payload.logger.error({ err }, `Admin ${id} couldn’t be marked as no longer invited`)
  }
}
const nobody: FieldAccess = () => false

const withPasswordLinks = (users: CollectionConfig): CollectionConfig => ({
  ...users,
  endpoints: [...(Array.isArray(users.endpoints) ? users.endpoints : []), ...passwordLinkEndpoints],
  fields: [
    ...users.fields,
    // On Users → Create: a link (the default) or a password typed now
    {
      name: 'passwordChoice',
      type: 'ui',
      admin: { components: { Field: '@/core/password-links/PasswordChoice#PasswordChoice' } },
    },
    // Set by that choice; never stored
    {
      name: 'passwordLink',
      type: 'checkbox',
      virtual: true,
      access: { update: nobody },
      admin: { hidden: true },
    },
    // When they were invited, until they set their own password
    {
      name: 'invitedAt',
      type: 'date',
      access: { create: nobody, update: nobody },
      admin: { hidden: true },
    },
    {
      name: 'passwordLinkPanel',
      type: 'ui',
      admin: {
        components: { Field: '@/core/password-links/PasswordLinkPanel#PasswordLinkPanel' },
        condition: (_data, _siblings, { user }) => isFullAdmin(user),
        position: 'sidebar',
      },
    },
  ],
  hooks: {
    ...users.hooks,
    beforeChange: [
      ...(users.hooks?.beforeChange ?? []),
      ({ context, data, operation, originalDoc }) => {
        // A password typed in for an account (Change password): noted here, as Payload takes it
        // out of the data before the hooks after the save
        if (operation === 'update' && data.password && originalDoc?.id !== undefined)
          context[TYPED] = String(originalDoc.id)
        if (operation !== 'create' || data.passwordLink !== true) return data
        // For this account only (another one made with the same req isn't invited)
        context[INVITE] = String(data.email ?? '').toLowerCase()
        // A password nobody knows, until they set their own: the form fills one in, and an API
        // call may send none
        return { ...data, password: data.password || crypto.randomBytes(32).toString('base64url') }
      },
    ],
    afterChange: [
      ...(users.hooks?.afterChange ?? []),
      async ({ context, doc, operation, req }) => {
        // Their password typed in for them (Change password): no longer waiting
        if (operation === 'update' && context[TYPED] === String(doc.id)) {
          delete context[TYPED]
          if (!doc.invitedAt) return doc
          await clearInvite(req.payload, users.slug as CollectionSlug, doc.id, req)
          return { ...doc, invitedAt: null }
        }
        if (operation !== 'create' || !doc.email) return doc
        if (context[INVITE] !== String(doc.email).toLowerCase()) return doc
        delete context[INVITE]
        // Straight to the database: the field can't be set through Payload (above)
        await req.payload.db.updateOne({
          collection: users.slug as CollectionSlug,
          data: { invitedAt: new Date().toISOString() },
          id: doc.id,
          req,
        })
        const link = await issuePasswordLink(req.payload, doc.id, INVITE_DAYS, req)
        // Sent even where it won't reach them (staging's one test inbox, so it can be checked);
        // without sending set up, or when it fails, the account still says they're invited, and
        // "Send a link" on it sends again or shows one to copy
        const sent = await emailPasswordLink(req.payload, doc.email, link, { days: INVITE_DAYS, invite: true })
        if (!sent) req.payload.logger.warn(`The invite to admin ${doc.id} wasn’t emailed: send it again from their account`)
        return { ...doc, invitedAt: new Date().toISOString() }
      },
    ],
    // Their own password set from a link: no longer waiting. With the operation's req, inside its
    // transaction (a write of its own would wait for the row the reset still holds); a failure is
    // logged, never thrown, so it can't undo the new password
    afterOperation: [
      ...(users.hooks?.afterOperation ?? []),
      async ({ operation, req, result }) => {
        if (operation !== 'resetPassword') return result
        const id = (result as { user?: { id?: number | string } } | null)?.user?.id
        if (id) await clearInvite(req.payload, users.slug as CollectionSlug, id, req)
        return result
      },
    ],
    // Logged in with a password some other way: no longer waiting either
    afterLogin: [
      ...(users.hooks?.afterLogin ?? []),
      async ({ req, user }) => {
        if ((user as { invitedAt?: string | null }).invitedAt)
          await clearInvite(req.payload, users.slug as CollectionSlug, user.id, req)
        return user
      },
    ],
  },
})

/** Links to set a password on the admins' collection (`admin.user`) */
export const passwordLinksPlugin = (): Plugin => (config) => {
  const adminSlug = config.admin?.user ?? 'users'
  return {
    ...config,
    collections: (config.collections ?? []).map((c) => (c.slug === adminSlug ? withPasswordLinks(c) : c)),
  }
}
