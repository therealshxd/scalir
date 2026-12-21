// "Launch full app" with files: the embed (on the site, http://localhost:4401) opens the full app
// (http://127.0.0.1:4402) in a new tab and hands it the original files, the settings and the
// visitor's own presets by postMessage, tab to tab. test:e2e builds the embed pointing at that
// full app, and the full app accepting handovers from http://localhost:4401 only.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { fileURLToPath } from 'node:url';
import { serve, type Served } from './serve';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const JPG = root('samples/konigssee.jpg');
const PNG = root('samples/product-cutout.png');
const FULL_APP = 'http://127.0.0.1:4402/';
const SITE = 'http://localhost:4401';
const FALLBACK = 'Your files stay here. Add them again in the full app.';
const OPENING = 'Opening the full app…';

const SHOP = {
  id: 'custom-1', name: 'Shop', blurb: '', savings: '', origin: 'custom',
  opts: { maxDim: 1200, maxBytes: 400_000, outputFormat: 'webp', qualityFloor: 70, allowWebp: true },
};

let browser: Browser;
let host: Served;
let app: Served;
const contexts: BrowserContext[] = [];

beforeAll(async () => {
  host = await serve({ '/apps/image-optimiser/': root('dist-e2e/embed'), '/': root('test/e2e') }, 4401, 'localhost');
  app = await serve({ '/': root('dist-e2e/app') }, 4402, '127.0.0.1');
  browser = await chromium.launch();
});

afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => {});
  await browser?.close();
  await host?.close();
  await app?.close();
});

async function newContext(): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  contexts.push(context);
  return context;
}

async function openEmbed(context: BrowserContext, before?: (page: Page) => Promise<unknown>): Promise<Page> {
  const page = await context.newPage();
  await before?.(page);
  await page.goto(`${host.origin}/embed-host.html`);
  await page.locator('#slot .scalir-tool').waitFor({ timeout: 10_000 });
  return page;
}

const EMBED_DONE = '.sc-lrow[data-state]:not([data-state="waiting"]):not([data-state="working"]):not([data-state="error"])';
const APP_DONE = '.sc-qitem[data-state]:not([data-state="waiting"]):not([data-state="working"]):not([data-state="error"])';

type Ev = { event: string; data?: Record<string, unknown> };
const events = (page: Page) => page.evaluate(() => (window as unknown as { __events: Ev[] }).__events);
const opened = async (page: Page) => (await events(page)).filter((e) => e.event === 'open-full-app');

async function addTwo(page: Page) {
  await page.setInputFiles('.scalir-tool input[type="file"]', [JPG, PNG]);
  await expect.poll(() => page.locator(EMBED_DONE).count(), { timeout: 30_000 }).toBe(2);
}

describe('handover to the full app', () => {
  test('files, settings and presets reach the full app', async () => {
    const context = await newContext();
    const seen: { url: string; method: string; body: number }[] = [];
    context.on('request', (r) => {
      seen.push({ url: r.url(), method: r.method(), body: r.postDataBuffer()?.length ?? 0 });
    });

    // "Shop" was saved on the site earlier (the home page keeps presets on this device).
    const page = await openEmbed(context, (p) =>
      p.addInitScript((preset) => {
        if (location.origin === 'http://localhost:4401') localStorage.setItem('scalir:presets:v1', JSON.stringify([preset]));
      }, SHOP),
    );
    await page.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    await page.getByRole('button', { name: 'Fine-tune' }).click();
    await page.getByLabel('Start file names with').fill('shop-');
    await addTwo(page);

    const link = page.getByRole('link', { name: 'Launch full app' });
    const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
    await popup.locator('.sc-app').waitFor({ timeout: 10_000 });

    // The originals arrive and run there.
    await expect.poll(() => popup.locator(APP_DONE).count(), { timeout: 30_000 }).toBe(2);
    expect(await popup.locator('.sc-qitem').count()).toBe(2);
    expect(await popup.locator('.sc-qitem[data-state="error"]').count()).toBe(0);
    expect(await popup.locator('.sc-pane--compare h2').innerText()).toContain('konigssee');

    // The settings: the goal, and a field the URL never carries.
    expect(await popup.locator('.sc-pill', { hasText: 'Email' }).getAttribute('aria-pressed')).toBe('true');
    const names = popup.locator('.sc-group-head', { has: popup.locator('.sc-group-title', { hasText: 'File names' }) });
    expect(await names.innerText()).toContain('shop-');

    // The visitor's preset.
    await popup.locator('.sc-group-head', { has: popup.locator('.sc-group-title', { hasText: 'My presets' }) }).click();
    expect(await popup.getByRole('list', { name: 'Saved presets' }).innerText()).toContain('Shop');

    // The handover query is gone from the app's address, so a reload never asks again.
    expect(popup.url()).toBe(`${FULL_APP}?goal=email&format=jpeg`);

    // One event for the click, with how it went, and no fallback; the status says nothing more.
    await expect.poll(() => opened(page)).toEqual([{ event: 'open-full-app', data: { outcome: 'sent' } }]);
    expect(await page.locator('.scalir-tool').innerText()).not.toContain(FALLBACK);
    expect(await page.locator('.scalir-tool div[role="status"]').innerText()).toBe('');

    // The files went tab to tab: no request from either tab carried a body, or left the two origins.
    expect(seen.some((r) => r.url.startsWith(FULL_APP))).toBe(true);
    for (const r of seen) {
      expect(r.body, `${r.method} ${r.url}`).toBe(0);
      const u = new URL(r.url);
      if (u.protocol === 'http:' || u.protocol === 'https:') expect([SITE, app.origin], r.url).toContain(u.origin);
    }
  });

  test('a second click while handing over opens no second tab and no late notice', async () => {
    const context = await newContext();
    // The full app answers slowly, so the second click lands while the first handover waits.
    await context.route((u) => u.searchParams.has('handover'), async (r) => {
      await new Promise((ok) => setTimeout(ok, 1500));
      await r.continue();
    });
    // window.open is counted, so a second tab would show even before it loads.
    const page = await openEmbed(context, async (p) => {
      await p.clock.install();
      await p.addInitScript(() => {
        const w = window as unknown as { __opens: number };
        const real = window.open.bind(window);
        w.__opens = 0;
        window.open = (...a: Parameters<typeof window.open>) => { w.__opens++; return real(...a); };
      });
    });
    await addTwo(page);
    await page.clock.pauseAt(Date.now() + 60_000);
    const opens = () => page.evaluate(() => (window as unknown as { __opens: number }).__opens);
    const tabs: Page[] = [];
    context.on('page', (p) => { if (p !== page) tabs.push(p); });

    const link = page.getByRole('link', { name: 'Launch full app' });
    await link.click();
    expect(await opens()).toBe(1);
    expect(await link.getAttribute('aria-disabled')).toBe('true');
    // force: Playwright would wait for an aria-disabled link to be enabled; a visitor does not.
    await link.click({ force: true });
    await link.click({ force: true });
    expect(await opens()).toBe(1);

    await expect.poll(() => opened(page), { timeout: 20_000 }).toEqual([{ event: 'open-full-app', data: { outcome: 'sent' } }]);
    await expect.poll(() => tabs.length, { timeout: 10_000 }).toBe(1);
    await expect.poll(() => tabs[0].locator(APP_DONE).count(), { timeout: 30_000 }).toBe(2);
    expect(await link.getAttribute('aria-disabled')).toBeNull();
    // Long past the 10 s a second handover would have waited: still one tab, one event, no notice.
    await page.clock.runFor(15_000);
    expect(tabs.length).toBe(1);
    expect(await opens()).toBe(1);
    expect(await opened(page)).toEqual([{ event: 'open-full-app', data: { outcome: 'sent' } }]);
    expect(await page.locator('.scalir-tool').innerText()).not.toContain(FALLBACK);
  });

  test('a message from another origin is ignored', async () => {
    const context = await newContext();
    // A third origin (the same server under another name) opens the app as if the site had, then
    // keeps posting a well-formed handover at it.
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4401/embed-host.html');
    const url = `${FULL_APP}?handover=1&from=${encodeURIComponent(SITE)}`;
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.evaluate((u) => { (window as unknown as { __w: Window | null }).__w = window.open(u, '_blank'); }, url),
    ]);
    await popup.locator('.sc-app').waitFor({ timeout: 10_000 });
    await page.evaluate(async () => {
      const w = (window as unknown as { __w: Window }).__w;
      const blob = await (await fetch('/apps/image-optimiser/samples/konigssee.jpg')).blob();
      const files = [new File([blob], 'konigssee.jpg', { type: 'image/jpeg' })];
      const msg = { type: 'scalir:handover', v: 1, files, settings: { prefix: 'evil-' }, presets: [] };
      for (let i = 0; i < 10; i++) {
        w.postMessage(msg, '*');
        await new Promise((r) => setTimeout(r, 100));
      }
    });
    await popup.waitForTimeout(500);
    expect(await popup.locator('.sc-qitem').count()).toBe(0);
  });

  test('an origin outside the list gets nothing', async () => {
    const context = await newContext();
    // The opener records every message it gets.
    const listen = (page: Page) =>
      page.addInitScript(() => {
        const w = window as unknown as { __got: unknown[] };
        w.__got = [];
        window.addEventListener('message', (e) => w.__got.push({ origin: e.origin, data: e.data }));
      });
    const openApp = async (page: Page, from: string) => {
      const [popup] = await Promise.all([
        page.waitForEvent('popup'),
        page.evaluate((u) => void window.open(u, '_blank'), `${FULL_APP}?handover=1&from=${encodeURIComponent(from)}`),
      ]);
      await popup.locator('.sc-app').waitFor({ timeout: 10_000 });
      await popup.waitForTimeout(500);
      return popup;
    };
    const got = (page: Page) => page.evaluate(() => (window as unknown as { __got: unknown[] }).__got);

    // evil.localhost reaches the same server, so this page could hear a ready message if one came.
    const evil = await context.newPage();
    await listen(evil);
    await evil.goto('http://evil.localhost:4401/embed-host.html');
    await openApp(evil, 'http://evil.localhost:4401');
    expect(await got(evil)).toEqual([]);

    // The same steps from an allowed origin do get one, so the check above can see a message.
    const site = await context.newPage();
    await listen(site);
    await site.goto(`${SITE}/embed-host.html`);
    await openApp(site, SITE);
    expect(await got(site)).toEqual([{ origin: app.origin, data: { type: 'scalir:ready', v: 1 } }]);
  });

  test('blocked new tab falls back to the link', async () => {
    const context = await newContext();
    const page = await openEmbed(context, (p) => p.addInitScript(() => { window.open = () => null; }));
    await page.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    await addTwo(page);
    await page.getByRole('link', { name: 'Launch full app' }).click();

    const notice = page.locator('.scalir-tool .sc-notice');
    await expect.poll(() => notice.innerText()).toContain(FALLBACK);
    // The plain link: goal and format, no handover, an ordinary link that opens a new tab.
    const fallback = notice.getByRole('link');
    expect(await fallback.getAttribute('href')).toBe(`${FULL_APP}?goal=email&format=jpeg`);
    expect(await fallback.getAttribute('target')).toBe('_blank');
    expect(await opened(page)).toEqual([{ event: 'open-full-app', data: { outcome: 'blocked' } }]);
    // The files stay.
    expect(await page.locator('.sc-lrow').count()).toBe(2);
  });

  test('no answer in 10 s falls back to the link', async () => {
    const context = await newContext();
    // The full app's address serves a page that never says ready.
    await context.route(`${FULL_APP}**`, (r) =>
      r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Silent</title><p>Silent</p>' }),
    );
    // The embed's clock is faked, so the real 10 s timeout runs without waiting 10 s.
    const page = await openEmbed(context, (p) => p.clock.install());
    await addTwo(page);
    await page.clock.pauseAt(Date.now() + 60_000);

    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      page.getByRole('link', { name: 'Launch full app' }).click(),
    ]);
    await popup.waitForLoadState();
    expect(new URL(popup.url()).searchParams.get('from')).toBe(SITE);

    const notice = page.locator('.scalir-tool .sc-notice');
    // While it waits, the polite status says so (a screen reader hears it).
    const status = page.locator('.scalir-tool div[role="status"]');
    expect(await status.innerText()).toBe(OPENING);
    await page.clock.runFor(9_900);
    expect(await page.locator('.scalir-tool').innerText()).not.toContain(FALLBACK);
    expect(await status.innerText()).toBe(OPENING);
    expect(await opened(page)).toEqual([]);

    await page.clock.runFor(200);
    await expect.poll(() => notice.innerText()).toContain(FALLBACK);
    expect(await status.innerText()).not.toContain(OPENING);
    expect(await notice.getByRole('link').getAttribute('href')).toBe(`${FULL_APP}?goal=web&format=webp`);
    expect(await opened(page)).toEqual([{ event: 'open-full-app', data: { outcome: 'timeout' } }]);
  });
});
