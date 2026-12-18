import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { isFullAdmin } from '@/core/access'
import { getEmailDesign } from '@/core/email/design'
import { sampleEmail } from '@/core/email/template'
import { site } from '@/site.config'

// POST /next/test-email: sends a sample form notification to the logged-in editor, with the saved
// Email global (the "Send a test email to me" button under Sending).
export async function POST(request: Request): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: request.headers })
  if (!isFullAdmin(user) || !user.email)
    return Response.json({ ok: false, message: 'Please log in.' }, { status: 401 })

  try {
    const result = (await payload.sendEmail({
      html: sampleEmail(await getEmailDesign(payload), 'notification'),
      subject: `Test email from the ${site.name} website`,
      text: 'This is a test from the website admin (Email → Sending). If you can read it, the website can send email.',
      to: user.email,
    })) as { skipped?: boolean } | undefined
    if (result?.skipped) {
      return Response.json(
        {
          ok: false,
          message:
            'No email delivery is set up yet (a Resend key or an SMTP server), so nothing was sent.',
        },
        { status: 400 },
      )
    }
    return Response.json({
      ok: true,
      message: `Sent to ${user.email}. Check the inbox (and spam).`,
    })
  } catch (err) {
    payload.logger.error({ err, msg: 'Test email failed' })
    return Response.json(
      { ok: false, message: `The email service refused it: ${(err as Error).message}` },
      { status: 502 },
    )
  }
}
