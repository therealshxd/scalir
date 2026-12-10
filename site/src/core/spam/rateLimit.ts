/**
 * A sliding-window rate limit held in memory: at most `limit` hits per `windowMs` for each key.
 * The site runs as one server process, so memory is enough; a restart clears it.
 */
export function createRateLimit({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>()

  return function allow(key: string, now = Date.now()) {
    const recent = (hits.get(key) ?? []).filter((at) => now - at < windowMs)
    // Drop keys that have gone quiet so the map can't grow without end
    if (hits.size > 10_000) {
      for (const [k, times] of hits) if (!times.some((at) => now - at < windowMs)) hits.delete(k)
    }
    if (recent.length >= limit) {
      hits.set(key, recent)
      return false
    }
    recent.push(now)
    hits.set(key, recent)
    return true
  }
}
