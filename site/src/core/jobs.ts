import type { Payload } from 'payload'

/**
 * Payload's job runner marks a job `processing` while it runs. A server that stops mid-run (every
 * deploy restarts it, and the CRM and scheduled-publish jobs run every minute) leaves the job marked
 * so for good: the runner only takes jobs that aren't processing, and the scheduler won't queue a
 * task again while one is waiting or running. The task then never runs again (shad.digital's CRM
 * outbox, 27 November 2026: events sat Queued with no attempts). Released here, so it runs again.
 *
 * Fifteen minutes is far past any job here (a CRM run takes seconds, a newsletter send is one call),
 * so a job still running is never released.
 */
export const STUCK_AFTER_MS = 15 * 60_000

/** Marks jobs running for longer than `olderThanMs` as not running; returns how many */
export async function releaseStuckJobs(
  payload: Payload,
  { olderThanMs = STUCK_AFTER_MS, now = Date.now() }: { olderThanMs?: number; now?: number } = {},
): Promise<number> {
  // A site with no jobs has no jobs collection
  if (payload.collections && !payload.collections['payload-jobs']) return 0
  try {
    const { docs } = await payload.update({
      collection: 'payload-jobs',
      where: {
        and: [
          { processing: { equals: true } },
          { completedAt: { exists: false } },
          { updatedAt: { less_than: new Date(now - olderThanMs).toISOString() } },
        ],
      },
      data: { processing: false },
      overrideAccess: true,
    })
    if (docs.length)
      payload.logger.warn(`Released ${docs.length} job(s) left running by a stopped server`)
    return docs.length
  } catch (error) {
    // Never stops the server: the next sweep tries again
    payload.logger.error({ err: error }, 'Could not release stuck jobs')
    return 0
  }
}

/** On start, and every five minutes after, jobs left running by a server that has gone are freed */
export function watchForStuckJobs(payload: Payload) {
  void releaseStuckJobs(payload)
  const timer = setInterval(() => void releaseStuckJobs(payload), 5 * 60_000)
  timer.unref?.()
}
