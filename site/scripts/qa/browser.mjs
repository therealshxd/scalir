// Shared by the QA scripts: launches Chromium (Playwright's, or CHROME_PATH)
// and resolves the site's address once, so a slow local DNS can't skew timings.
import { chromium } from '@playwright/test'
import dns from 'node:dns/promises'

export const baseUrl = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '')

export const launch = async () => {
  const { hostname } = new URL(baseUrl)
  const args = []
  // Chromium resolves localhost and any *.localhost itself (shad.agency's previews locally)
  const local = ['localhost', '127.0.0.1'].includes(hostname) || hostname.endsWith('.localhost')
  if (!local) {
    const { address } = await dns.lookup(hostname, { family: 4 })
    args.push(`--host-resolver-rules=MAP ${hostname} ${address}`)
  }
  return chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args })
}
