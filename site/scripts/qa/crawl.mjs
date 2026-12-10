// pnpm qa:crawl <base url>
// Visits every page in the sitemap plus every internal link found, at desktop
// width, then checks phone (390px) and tablet (820px) for sideways scrolling.
// Reports per page: status, broken images, missing alt text, console errors,
// failed requests, title, description, number of <h1>, overflow.
// Add PREVIEW=1 to browse as a logged-in editor (sees past the coming soon page).
import { baseUrl, launch } from './browser.mjs'

const browser = await launch()
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
if (process.env.PREVIEW) {
  await ctx.addCookies([{ name: 'payload-token', value: 'qa-preview', url: baseUrl }])
}
const sitemap = await (await ctx.request.get(`${baseUrl}/sitemap.xml`)).text()
const queue = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
if (!queue.includes('/')) queue.unshift('/')
const seen = new Set()
const external = new Set()
let problems = 0

while (queue.length) {
  const path = queue.shift()
  if (seen.has(path)) continue
  seen.add(path)
  const page = await ctx.newPage()
  const errors = []
  const failed = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 140)))
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 140)}`))
  page.on('response', (r) => {
    if (r.status() >= 400 && new URL(r.url()).pathname !== path)
      failed.push(`${r.status()} ${r.url()}`)
  })
  const res = await page.goto(baseUrl + path, { waitUntil: 'networkidle' }).catch(() => null)
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y)
      await new Promise((r) => setTimeout(r, 60))
    }
  })
  const info = await page.evaluate(() => ({
    title: document.title,
    description: document.querySelector('meta[name=description]')?.content || '',
    h1: document.querySelectorAll('h1').length,
    noAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
    broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length,
    links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
  }))
  const overflow = []
  for (const w of [390, 820]) {
    await page.setViewportSize({ width: w, height: 900 })
    await page.waitForTimeout(200)
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth))
      overflow.push(w)
  }
  const issues = [
    res?.status() !== 200 && `status ${res?.status()}`,
    info.h1 !== 1 && `${info.h1} <h1>`,
    !info.description && 'no description',
    info.noAlt && `${info.noAlt} images without alt`,
    info.broken && `${info.broken} broken images`,
    errors.length && `console: ${errors.join(' | ')}`,
    failed.length && `failed: ${[...new Set(failed)].join(', ')}`,
    overflow.length && `sideways scroll at ${overflow.join(', ')}px`,
  ].filter(Boolean)
  problems += issues.length
  console.log(
    `${path.padEnd(40)} ${issues.length ? issues.join('; ') : 'ok'} | ${info.title.slice(0, 60)}`,
  )
  for (const href of info.links) {
    if (!href || href.startsWith('#') || /^(mailto|tel):/.test(href)) continue
    const u = new URL(href, baseUrl + path)
    if (u.origin !== new URL(baseUrl).origin) external.add(u.href)
    else if (!/^\/(admin|api|next)\b/.test(u.pathname) && !seen.has(u.pathname))
      queue.push(u.pathname)
  }
  await page.close()
}
console.log(
  `\n${seen.size} pages, ${problems} problems. External links: ${[...external].join(', ') || 'none'}`,
)
await browser.close()
process.exit(problems ? 1 : 0)
