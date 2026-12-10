// No imports: the Payload config reads this (through src/core.content.ts).

/** A job's page. */
export const jobPath = (job: { slug?: string | null }) => (job.slug ? `/careers/${job.slug}` : null)
