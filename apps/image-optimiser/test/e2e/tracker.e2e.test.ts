// The "you've converted N of images" tally, in the embed and the full app, in a real browser. The
// embed is built twice: as shipped (no sign-up address) and with one (dist-e2e/embed-signup), to
// test both states of the sign-up sentence.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { serve, type Served } from './serve';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const JPG = root('samples/konigssee.jpg');
const PNG = root('samples/product-cutout.png');
const LAKE = root('samples/lake-autumn.jpg');

let browser: Browser;
let plain: Served;
let withSignup: Served;
let app: Served;
const contexts: BrowserContext[] = [];

beforeAll(async () => {
  plain = await serve({ '/apps/image-optimiser/': root('dist-e2e/embed'), '/': root('test/e2e') }, 4405, 'localhost');
  withSignup = await serve({ '/apps/image-optimiser/': root('dist-e2e/embed-signup'), '/': root('test/e2e') }, 4406, 'localhost');
  app = await serve({ '/': root('dist-e2e/app') }, 4402, '127.0.0.1');
  browser = await chromium.launch();
});
afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => {});
  await browser?.close();
  await plain?.close(); await withSignup?.close(); await app?.close();
});

async function ctx(width = 1440) {
  const c = await browser.newContext({ viewport: { width, height: 900 } });
  contexts.push(c);
  return c;
}
async function embed(c: BrowserContext, origin: string): Promise<Page> {
  const page = await c.newPage();
  await page.goto(`${origin}/embed-host.html`);
  await page.locator('#slot .scalir-tool').waitFor();
  return page;
}
const DONE = '.sc-lrow[data-state]:not([data-state="waiting"]):not([data-state="working"]):not([data-state="error"])';
const tracker = (page: Page) => page.locator('.sc-tracker');

describe('converted tally in the embed', () => {
  test('nothing at zero, a sentence after the first batch, and no "0 bytes" line anywhere', async () => {
    const c = await ctx();
    const page = await embed(c, plain.origin);
    expect((await tracker(page).innerText()).trim()).toBe('');
    expect(await page.locator('#slot').innerText()).not.toMatch(/bytes uploaded|0 bytes/);
    await page.setInputFiles('.scalir-tool input[type="file"]', [JPG, PNG]);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(2);
    await expect.poll(async () => (await tracker(page).innerText()).trim(), { timeout: 5_000 })
      .toMatch(/^You've converted \d+(\.\d)? MB of images for free using Scalir!$/);
    expect(await page.locator('#slot').innerText()).not.toMatch(/bytes uploaded|0 bytes/);
    // The drop zone's privacy promise is a different line and stays.
    await page.reload();
    await page.locator('#slot .scalir-tool').waitFor();
    expect(await page.locator('#slot').innerText()).toContain('Nothing is uploaded. Your images stay on this device.');
  });

  test('the total survives a reload, adds up across tabs, and changing the goal or format adds nothing', async () => {
    const c = await ctx();
    const a = await embed(c, plain.origin);
    await a.setInputFiles('.scalir-tool input[type="file"]', [JPG]);
    await expect.poll(() => a.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    await expect.poll(async () => (await tracker(a).innerText()).trim().length).toBeGreaterThan(0);
    const stored = () => a.evaluate(() => JSON.parse(localStorage.getItem('scalir:converted:v1')!).bytes as number);
    const first = await stored();
    expect(first).toBeGreaterThan(700_000); // konigssee.jpg is about 741 KB

    // Re-running with another purpose and format does not count the same file again.
    await a.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    await a.getByRole('button', { name: 'JPG', exact: true }).click();
    await expect.poll(() => a.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    await a.waitForTimeout(500);
    expect(await stored()).toBe(first);

    // A second tab adds its own batch: nothing is lost, and the first tab shows the sum.
    const b = await embed(c, plain.origin);
    expect((await tracker(b).innerText()).trim()).not.toBe('');
    await b.setInputFiles('.scalir-tool input[type="file"]', [PNG]);
    await expect.poll(() => b.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    await expect.poll(() => stored(), { timeout: 5_000 }).toBeGreaterThan(first + 250_000);
    const sentence = (await tracker(b).innerText()).trim();
    await expect.poll(async () => (await tracker(a).innerText()).trim(), { timeout: 5_000 }).toBe(sentence);
  });

  test('nothing is sent: the tally is in no analytics event, and no request carries it', async () => {
    const c = await ctx();
    const page = await embed(c, plain.origin);
    const requests: string[] = [];
    page.on('request', (r) => requests.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`));
    await page.setInputFiles('.scalir-tool input[type="file"]', [JPG]);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    await page.waitForTimeout(500);
    const events = JSON.stringify(await page.evaluate(() => (window as unknown as { __events: unknown[] }).__events));
    expect(events).not.toMatch(/converted|tally/i);
    for (const r of requests) expect(r).not.toMatch(/converted|tally/i);
    expect(requests.every((r) => r.includes('localhost'))).toBe(true);
  });

  test('without a sign-up address the sentence is not on the page and not in the bundle', async () => {
    const c = await ctx();
    const page = await embed(c, plain.origin);
    await page.setInputFiles('.scalir-tool input[type="file"]', [JPG]);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    await expect.poll(async () => (await tracker(page).innerText()).trim().length).toBeGreaterThan(0);
    expect(await page.locator('#slot').innerText()).not.toContain('Want more stats');
    expect(await page.locator('#slot a', { hasText: 'Sign up' }).count()).toBe(0);
    for (const dir of ['dist-e2e/embed', 'dist-e2e/app']) {
      const files = (await readdir(root(dir), { recursive: true })).filter((f) => /\.(js|html)$/.test(String(f)));
      for (const f of files) {
        const text = await readFile(join(root(dir), String(f)), 'utf8');
        expect(text, `${dir}/${f}`).not.toContain('Sign up for an account');
      }
    }
  });

  test('with a sign-up address the sentence follows the tally, with the link', async () => {
    const c = await ctx();
    const page = await embed(c, withSignup.origin);
    expect((await tracker(page).innerText()).trim()).toBe('');
    await page.setInputFiles('.scalir-tool input[type="file"]', [JPG]);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    await expect.poll(async () => (await tracker(page).innerText()).trim(), { timeout: 5_000 })
      .toMatch(/^You've converted .* of images for free using Scalir!\s+Want more stats\? Sign up for an account and store your settings across devices!$/);
    const link = page.locator('.sc-tracker a', { hasText: 'Sign up for an account' });
    expect(await link.getAttribute('href')).toBe('http://127.0.0.1:4402/signup');
    expect(await link.getAttribute('rel')).toContain('noopener');
  });

  test('the footer does not change height when the tally first appears, at every layout, the website\'s 1080px column included', async () => {
    for (const [origin, width] of [[plain.origin, 1440], [plain.origin, 1096], [plain.origin, 1020], [plain.origin, 1000], [plain.origin, 768], [plain.origin, 375], [withSignup.origin, 1440], [withSignup.origin, 1096], [withSignup.origin, 768], [withSignup.origin, 375]] as const) {
      const c = await ctx(width);
      const page = await embed(c, origin);
      const footer = page.locator('.scalir-tool .sc-footer');
      // Idle, with no tally yet: the footer already holds the room the sentence will use.
      const idle = (await footer.boundingBox())!.height;
      await page.setInputFiles('.scalir-tool input[type="file"]', [LAKE]);
      await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
      await expect.poll(async () => (await tracker(page).innerText()).trim().length, { timeout: 5_000 }).toBeGreaterThan(0);
      const withTally = (await footer.boundingBox())!.height;
      const hidden = idle;
      expect(Math.abs(withTally - hidden), `${width}px ${origin}`).toBeLessThanOrEqual(2);
    }
  });
});

describe('converted tally in the full app', () => {
  test('the top bar keeps its totals without the old line, and the tally sits in the settings column', async () => {
    const c = await ctx();
    const page = await c.newPage();
    await page.goto(`${app.origin}/`);
    await page.locator('.sc-app').waitFor();
    expect(await page.locator('.sc-topbar').innerText()).not.toMatch(/bytes uploaded|0 bytes/);
    await page.setInputFiles('.sc-app input[type="file"]', [JPG, PNG]);
    await expect.poll(() => page.locator('.sc-qitem[data-state]:not([data-state="working"]):not([data-state="waiting"])').count(), { timeout: 30_000 }).toBe(2);
    await expect.poll(async () => (await page.locator('.sc-topbar .sc-totals').innerText()).trim(), { timeout: 5_000 }).toMatch(/^2 images, [\d.]+ MB to [\d.]+ MB$/);
    expect(await page.locator('.sc-topbar').innerText()).not.toMatch(/bytes uploaded|0 bytes/);
    await expect.poll(async () => (await page.locator('.sc-pane--settings .sc-tracker').innerText()).trim(), { timeout: 5_000 })
      .toMatch(/^You've converted [\d.]+ MB of images for free using Scalir!$/);
    expect(await page.locator('.sc-app').innerText()).not.toContain('Want more stats');
  });

  test('on a phone the tally sits under the page, and nothing about it is announced', async () => {
    const c = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true });
    contexts.push(c);
    const page = await c.newPage();
    await page.goto(`${app.origin}/`);
    await page.locator('.sc-app').waitFor();
    await page.setInputFiles('.sc-app input[type="file"]', [JPG]);
    await expect.poll(() => page.locator('.sc-qitem[data-state]:not([data-state="working"]):not([data-state="waiting"])').count(), { timeout: 30_000 }).toBe(1);
    const t = page.locator('.sc-foot .sc-tracker');
    await expect.poll(async () => (await t.innerText()).trim().length, { timeout: 5_000 }).toBeGreaterThan(0);
    expect(await t.evaluate((el) => !el.closest('[aria-live], [role="status"], [role="alert"]'))).toBe(true);
  });
});
