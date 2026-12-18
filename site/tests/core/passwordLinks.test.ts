import { afterEach, describe, expect, it, vi } from 'vitest'

// Links to set a password (src/core/password-links): a link Payload's reset page takes, lasting as
// long as asked; email that reaches the admin only without a test inbox; only a full admin sends one

vi.mock('@/core/email/adapter', () => ({ chooseDelivery: (email: { provider?: string }) => (email?.provider ? {} : null) }))
vi.mock('@/core/email/design', () => ({ getEmailDesign: async () => ({ colours: { button: '#000', buttonText: '#fff' } }) }))
vi.mock('@/core/email/template', () => ({
  emailButton: () => '<a>button</a>',
  escapeHTML: (s: string) => s,
  renderEmail: (_d: unknown, { html }: { html: string }) => html,
}))

const fakePayload = (email: Record<string, unknown> = { provider: 'resend' }) => {
  const updates: { data: Record<string, string>; id: unknown }[] = []
  const sent: { to: string; html: string }[] = []
  return {
    config: { admin: { user: 'users' }, routes: { admin: '/admin' } },
    db: { updateOne: async (args: { data: Record<string, string>; id: unknown }) => updates.push(args) },
    findGlobal: async () => email,
    logger: { error: () => {} },
    sendEmail: async (message: { to: string; html: string }) => sent.push(message),
    sent,
    updates,
  }
}

describe('a link to set a password', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('is Payload’s reset page with a new long token, lasting the days asked', async () => {
    const { issuePasswordLink } = await import('@/core/password-links/links')
    const payload = fakePayload()
    const before = Date.now()
    const link = await issuePasswordLink(payload as never, 7, 7)
    const token = link.split('/admin/reset/')[1]
    expect(token).toMatch(/^[a-f0-9]{64}$/)
    const { data } = payload.updates[0]
    expect(data.resetPasswordToken).toBe(token)
    const lasts = new Date(data.resetPasswordExpiration).getTime() - before
    expect(lasts).toBeGreaterThan(7 * 86_400_000 - 5_000)
    expect(lasts).toBeLessThan(7 * 86_400_000 + 5_000)
    expect(await issuePasswordLink(payload as never, 7, 1)).not.toBe(link)
  })

  it('reaches the admin only when sending is set up and there is no test inbox', async () => {
    const { emailReachesAdmins } = await import('@/core/password-links/links')
    expect(await emailReachesAdmins(fakePayload() as never)).toBe(true)
    expect(await emailReachesAdmins(fakePayload({}) as never)).toBe(false)
    vi.stubEnv('EMAIL_OVERRIDE_TO', 'test@example.com')
    expect(await emailReachesAdmins(fakePayload() as never)).toBe(false)
  })

  it('is emailed with the link and how long it lasts', async () => {
    const { emailPasswordLink } = await import('@/core/password-links/links')
    const payload = fakePayload()
    await emailPasswordLink(payload as never, 'new@example.com', 'https://x/admin/reset/abc', { days: 7, invite: true })
    expect(payload.sent[0].to).toBe('new@example.com')
    expect(payload.sent[0].html).toContain('https://x/admin/reset/abc')
    expect(payload.sent[0].html).toContain('7 days')
  })
})

describe('sending a link from an account', () => {
  it('is for full admins only', async () => {
    const { passwordLinkEndpoints } = await import('@/core/password-links/endpoints')
    const send = passwordLinkEndpoints.find((e) => e.method === 'post')!
    const res = await send.handler({ payload: fakePayload(), routeParams: { id: '2' }, user: null } as never)
    expect(res.status).toBe(403)
    const status = passwordLinkEndpoints.find((e) => e.method === 'get')!
    expect((await status.handler({ payload: fakePayload(), user: null } as never)).status).toBe(401)
  })
})

describe('the admins’ collection with links', () => {
  const hooksOf = async () => {
    const { passwordLinksPlugin } = await import('@/core/password-links/plugin')
    const config = passwordLinksPlugin()({
      admin: { user: 'users' },
      collections: [{ slug: 'users', auth: true, fields: [] }],
    } as never) as { collections: { hooks: Record<string, ((a: unknown) => unknown)[]> }[] }
    return config.collections[0].hooks
  }
  const req = () => {
    const payload = fakePayload()
    return { payload, req: { payload } }
  }

  it('gives an invited account a password nobody knows, and leaves a typed one alone', async () => {
    const [before] = (await hooksOf()).beforeChange
    const context: Record<string, unknown> = {}
    const made = (await before({ context, data: { email: 'A@x.com', passwordLink: true }, operation: 'create' })) as { password: string }
    expect(made.password.length).toBeGreaterThan(30)
    expect(context.passwordLinkInvite).toBe('a@x.com')
    const typed = (await before({ context: {}, data: { email: 'b@x.com', password: 'typed' }, operation: 'create' })) as { password: string }
    expect(typed.password).toBe('typed')
  })

  it('invites only the account the link was chosen for, once', async () => {
    const hooks = await hooksOf()
    const [before] = hooks.beforeChange
    const [after] = hooks.afterChange
    const { payload, req: r } = req()
    const context: Record<string, unknown> = {}
    await before({ context, data: { email: 'a@x.com', passwordLink: true }, operation: 'create' })
    // Another account made with the same req, with a typed password: no invite
    await after({ context, doc: { email: 'b@x.com', id: 2 }, operation: 'create', req: r })
    expect(payload.sent).toHaveLength(0)
    await after({ context, doc: { email: 'a@x.com', id: 1 }, operation: 'create', req: r })
    expect(payload.sent.map((m) => m.to)).toEqual(['a@x.com'])
    // Once: the marker is used up
    await after({ context, doc: { email: 'a@x.com', id: 3 }, operation: 'create', req: r })
    expect(payload.sent).toHaveLength(1)
  })

  it('stops saying they’re waiting once a password is set, however it’s set', async () => {
    const hooks = await hooksOf()
    const { payload, req: r } = req()
    const typed: Record<string, unknown> = {}
    await hooks.beforeChange[0]({ context: typed, data: { password: 'x' }, operation: 'update', originalDoc: { id: 5 } })
    await hooks.afterChange[0]({ context: typed, doc: { id: 5, invitedAt: '2026-12-18' }, operation: 'update', req: r })
    // Another account saved with the same req, no password typed: left alone
    await hooks.afterChange[0]({ context: typed, doc: { id: 9, invitedAt: '2026-12-18' }, operation: 'update', req: r })
    await hooks.afterOperation[0]({ operation: 'resetPassword', req: r, result: { user: { id: 6 } } })
    await hooks.afterLogin[0]({ req: r, user: { id: 7, invitedAt: '2026-12-18' } })
    await hooks.afterLogin[0]({ req: r, user: { id: 8, invitedAt: null } })
    expect(payload.updates.map((u) => [u.id, u.data.invitedAt])).toEqual([
      [5, null],
      [6, null],
      [7, null],
    ])
  })
})
