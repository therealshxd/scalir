import { expect, test, type Page } from '@playwright/test'

// The App section against a running, seeded site (tests/e2e/seed.ts). Run one file at a time: the
// tool's codecs use every core.

const WIDTHS = [375, 768, 1440]
const TOOL = '.scalir-tool'

const trackLayoutShift = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { __cls: number }
    w.__cls = 0
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
        if (!e.hadRecentInput) w.__cls += e.value
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })

const cls = (page: Page) => page.evaluate(() => (window as unknown as { __cls: number }).__cls)

const sampleDone = async (page: Page, scope = TOOL) => {
  await page.locator(scope).first().getByRole('button', { name: 'Try with sample photos' }).click()
  await expect(page.locator(`${scope} .sc-lrow`)).toHaveCount(4, { timeout: 60_000 })
  // The tool's own status line, spoken when every row has finished
  await expect(page.locator(`${scope} .sc-vh[role="status"]`).first()).toContainText(' to ', {
    timeout: 60_000,
  })
}

test('the shell is in the server HTML, with no h1', async ({ request }) => {
  const html = await (await request.get('/e2e-tool')).text()
  for (const text of [
    'What are these images for?',
    'Drop images anywhere on this page',
    'Try with sample photos',
    '0 bytes uploaded',
    'Open full app',
  ]) {
    expect(html).toContain(text)
  }
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  expect(main).not.toMatch(/<h1[\s>]/)
  expect(main).toContain('id="tool"')
})

test('Open full app goes to the configured address, with the starting settings', async ({ page }) => {
  await page.route('**/embed.js', (r) => r.abort())
  await page.goto('/e2e-convert')
  const href = await page.locator('.scalir-shell a:has-text("Open full app")').getAttribute('href')
  const url = new URL(href!)
  expect(url.origin).toBe('https://app.scalir.org')
  expect(url.searchParams.get('format')).toBe('jpeg')
})

for (const width of WIDTHS) {
  test(`mounts on scroll without layout shift, and the shell is as tall as the tool at ${width}px`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ viewport: { width, height: 800 } })
    const page = await context.newPage()
    await trackLayoutShift(page)
    // The shell's own height, with the bundle held back
    await page.route('**/embed.js', (r) => r.abort())
    await page.goto('/e2e-tool', { waitUntil: 'load' })
    const shell = await page.locator('.scalir-shell').evaluate((e) => e.getBoundingClientRect().height)
    await context.close()

    const live = await browser.newContext({ viewport: { width, height: 800 } })
    const p2 = await live.newPage()
    await trackLayoutShift(p2)
    await p2.goto('/e2e-tool', { waitUntil: 'load' })
    await p2.locator('[data-app-mount]').scrollIntoViewIfNeeded()
    await expect(p2.locator(TOOL)).toBeVisible({ timeout: 20_000 })
    await p2.waitForTimeout(600)
    const tool = await p2.locator(TOOL).evaluate((e) => e.getBoundingClientRect().height)
    expect(Math.abs(tool - shell)).toBeLessThanOrEqual(1)
    expect(await cls(p2)).toBeLessThanOrEqual(0.01)
    if (width === 1440) await sampleDone(p2)
    await live.close()
  })
}

test('empty optional fields mount the tool with its defaults', async ({ page }) => {
  await page.goto('/e2e-null')
  await page.locator('[data-app-mount]').scrollIntoViewIfNeeded()
  await expect(page.locator(TOOL)).toBeVisible({ timeout: 20_000 })
  await expect(page.locator(`${TOOL} #tool`).or(page.locator('#tool'))).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Website' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Open full app')).toBeVisible()
})

test('two sections load the bundle once, mount twice and get their own anchors', async ({ page }) => {
  const bundle: string[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('/embed.js')) bundle.push(r.url())
  })
  await page.goto('/e2e-two')
  await page.locator('[data-app-mount]').first().scrollIntoViewIfNeeded()
  await expect(page.locator('[data-app-mount]').first().locator(TOOL)).toBeVisible({ timeout: 20_000 })
  await page.locator('[data-app-mount]').nth(1).scrollIntoViewIfNeeded()
  await expect(page.locator('[data-app-mount]').nth(1).locator(TOOL)).toBeVisible({ timeout: 20_000 })
  expect(bundle).toHaveLength(1)
  await expect(page.locator('#tool')).toHaveCount(1)
  await expect(page.locator('#tool-2')).toHaveCount(1)
  await expect(page.getByText('The second tool.')).toBeVisible()
  // The second starts on Email
  await expect(page.locator('#tool-2').getByRole('button', { name: 'Email' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('a bundle that fails to load leaves the page and shows the message, without moving anything', async ({
  page,
}) => {
  await page.route('**/embed.js', (r) => r.abort())
  await page.goto('/e2e-tool')
  const before = await page.locator('[data-app-mount]').evaluate((e) => e.getBoundingClientRect().height)
  await page.locator('[data-app-mount]').scrollIntoViewIfNeeded()
  await expect(page.getByText('The image tool needs JavaScript to run in your browser.')).toBeVisible()
  const after = await page.locator('[data-app-mount]').evaluate((e) => e.getBoundingClientRect().height)
  expect(after).toBe(before)
  await expect(page.getByText('Drop images anywhere on this page')).toBeVisible()
  await expect(page.locator('footer')).toBeVisible()
})

test('with JavaScript off the page renders and says why the tool is not there', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto('/e2e-tool')
  await expect(page.locator('.sh-failed--static')).toBeVisible()
  await expect(page.locator('.sh-failed--static')).toHaveText(
    'The image tool needs JavaScript to run in your browser.',
  )
  await expect(page.getByText('What are these images for?')).toBeVisible()
  await context.close()
})

test('a convert page starts on JPG at full size', async ({ page }) => {
  await page.goto('/e2e-convert')
  await page.locator('[data-app-mount]').scrollIntoViewIfNeeded()
  await expect(page.locator(TOOL)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'JPG', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Full size, under 10 MB each, saved as JPG.')).toBeVisible()
  await expect(page.getByText('Preconfigured for HEIC → JPG at full size.')).toBeVisible()
})

test('the 100 KB page starts at 1280 px, under 0.1 MB', async ({ page }) => {
  await page.goto('/e2e-100kb')
  await page.locator('[data-app-mount]').scrollIntoViewIfNeeded()
  await expect(page.locator(TOOL)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('Up to 1280 px, under 0.1 MB each, saved as WebP.')).toBeVisible()
})

test('no request carries image bytes, the headers are right and HEIC runs under the CSP', async ({
  page,
}) => {
  const violations: string[] = []
  page.on('console', (m) => {
    if (/content security policy|refused to/i.test(m.text())) violations.push(m.text())
  })
  const carrying: string[] = []
  page.on('request', (r) => {
    const data = r.postDataBuffer()
    if (r.method() !== 'GET' && r.method() !== 'HEAD') carrying.push(`${r.method()} ${r.url()}`)
    if (data && data.length > 1000) carrying.push(`body ${r.url()}`)
  })
  const responses = new Map<string, Record<string, string>>()
  page.on('response', (r) => responses.set(new URL(r.url()).pathname, r.headers()))

  const main = await page.goto('/e2e-tool')
  expect(main!.headers()['content-security-policy']).toContain("'wasm-unsafe-eval'")
  expect(main!.headers()['cross-origin-opener-policy']).toBeUndefined()
  await page.locator('[data-app-mount]').scrollIntoViewIfNeeded()
  await expect(page.locator(TOOL)).toBeVisible({ timeout: 20_000 })
  await sampleDone(page)
  // The sample set includes a HEIC photo: every row finished with an output
  await expect(page.locator(`${TOOL} .sc-lrow[data-state="error"]`)).toHaveCount(0)

  expect(responses.get('/apps/image-optimiser/embed.js')?.['cache-control']).toBe('no-cache')
  const asset = [...responses].find(([p]) => p.startsWith('/apps/image-optimiser/assets/'))
  expect(asset?.[1]['cache-control']).toBe('public, max-age=31536000, immutable')
  expect(carrying).toEqual([])
  expect(violations).toEqual([])
})

test('analytics: the tool events and data-track clicks reach the core track(), never a file name', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __events: [string, unknown][]; umami: unknown }
    w.__events = []
    w.umami = { track: (event: string, data: unknown) => w.__events.push([event, data]) }
  })
  await page.goto('/e2e-tool')
  await page.locator('[data-app-mount]').scrollIntoViewIfNeeded()
  await expect(page.locator(TOOL)).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Email', exact: true }).click()
  await sampleDone(page)
  await page.getByRole('button', { name: /Download all/ }).click()
  await page.waitForTimeout(500)
  const events = await page.evaluate(() => (window as unknown as { __events: [string, unknown][] }).__events)
  const names = events.map(([n]) => n)
  for (const n of ['preset', 'goal', 'sample-photos', 'images-added', 'download-zip']) {
    expect(names, n).toContain(n)
  }
  expect(events.find(([n]) => n === 'preset')![1]).toMatchObject({ value: 'Email' })
  expect(JSON.stringify(events)).not.toMatch(/\.(jpg|png|heic)/i)
})

test('a click on a stand-in control before the tool loads is replayed in the tool', async ({ page }) => {
  await page.goto('/e2e-tool')
  // Immediately, before the observer has fired for a far-off section
  await page.getByRole('button', { name: 'Social', exact: true }).click()
  await expect(page.locator(TOOL)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('button', { name: 'Social', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('files chosen in the shell are handed to the tool', async ({ page }) => {
  await page.route('**/embed.js', async (r) => {
    await new Promise((res) => setTimeout(res, 1500))
    await r.continue()
  })
  await page.goto('/e2e-tool')
  await page.locator('[data-shell-input]').setInputFiles({
    name: 'one.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64',
    ),
  })
  await expect(page.locator(`${TOOL} .sc-lrow`)).toHaveCount(1, { timeout: 30_000 })
})

test('the roadmap section groups entries by status in order, with its own group note', async ({ page }) => {
  await page.goto('/e2e-roadmap')
  const titles = await page.locator('.roadmap-group-title').allTextContents()
  expect(titles).toEqual(['Shipped', 'Next'])
  await expect(page.getByText("The free tool you're using today.")).toBeVisible()
  await expect(page.getByText('E2E before and after')).toBeVisible()
  await expect(page.getByText('Shipped in 1.3.6')).toBeVisible()
  await expect(page.getByText('E2E more formats')).toHaveCount(0)
})
