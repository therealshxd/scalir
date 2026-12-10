// Runs once when the Next.js server starts. Booting Payload here (instead of on the first request)
// applies pending production migrations (`prodMigrations` in payload.config.ts) before any traffic
// is served, and makes a bad DATABASE_URI fail loudly in the deploy logs.
//
// With ALLOW_SEED=true it also seeds a site that has no pages yet (a fresh staging install), so
// seeding needs no shell on the server. It never touches a site that has content.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  // A site storing uploads in S3 without its bucket settings stops here, with the missing names in
  // the deploy log, rather than starting and failing every upload
  const { missingStorageSettings } = await import('@/core/storage')
  const missing = missingStorageSettings()
  if (missing.length) {
    throw new Error(
      `storage is 's3' but ${missing.join(', ')} is not set (core/README.md → Storage)`,
    )
  }

  const { createLocalReq, getPayload } = await import('payload')
  const { default: config } = await import('@payload-config')
  const payload = await getPayload({ config, cron: true })

  // Jobs a stopped server left marked as running would never run again (src/core/jobs.ts)
  const { watchForStuckJobs } = await import('@/core/jobs')
  watchForStuckJobs(payload)

  if (process.env.ALLOW_SEED === 'true') {
    const { totalDocs } = await payload.count({ collection: 'pages' })
    if (totalDocs === 0) {
      const { seed } = await import('@/endpoints/seed')
      await seed({ payload, req: await createLocalReq({}, payload) })
    }
  }
}
