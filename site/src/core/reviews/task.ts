import type { TaskConfig } from 'payload'

import { readConnection, removeLeftovers, syncGoogleReviews } from './sync'

// Every 6 hours, at 20 past (server time). The `nightly` queue is run by the autoRun cron in the
// site's payload.config.ts, which lists this task with the reviews module. Runs while a profile is
// connected, whether or not the reviews are switched on, so the copies stay in step with Google
// (a review deleted there goes from here too) until someone disconnects; with nothing to refresh
// from, it deletes copies older than 30 days.
export const syncGoogleReviewsTask: TaskConfig<{
  input: object
  output: { ok: boolean; message: string }
}> = {
  slug: 'syncGoogleReviews',
  label: 'Refresh Google reviews',
  schedule: [{ cron: '20 */6 * * *', queue: 'nightly' }],
  outputSchema: [
    { name: 'ok', type: 'checkbox', required: true },
    { name: 'message', type: 'text', required: true },
  ],
  // A refusal is saved for the admin to see; the next run tries again
  retries: 0,
  handler: async () => {
    const connection = await readConnection()
    if (!connection.account || !connection.location || !connection.refreshToken) {
      // Nothing to refresh from: copies older than 30 days, or with no profile chosen, go
      await removeLeftovers()
      return { output: { ok: true, message: 'Not connected.' } }
    }
    const result = await syncGoogleReviews()
    return {
      output: result.ok
        ? {
            ok: true,
            message: `${result.total} reviews (${result.added} new, ${result.updated} changed, ${result.removed} removed), ${result.shown} shown`,
          }
        : { ok: false, message: result.message },
    }
  },
}
