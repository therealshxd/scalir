// The full app (app.scalir.org, the desktop app and the self-host image) in a real browser, built
// as it ships: dist-e2e/app served on its own origin, http://127.0.0.1:4402. test:e2e builds it
// first. Each test gets a fresh browser context, so saved settings never leak between tests.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { fileURLToPath } from 'node:url';
import { serve, type Served } from './serve';
import JSZip from 'jszip';
import { readFile } from 'node:fs/promises';
import { exifSegment, GPS_TEXT, bytesContain } from '../fixtures';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const JPG = root('samples/konigssee.jpg');
const PNG = root('samples/product-cutout.png');
const PAYPAL = 'https://www.paypal.com/ncp/payment/5ZZUTJ98X9E78';

let browser: Browser;
let app: Served;
let sub: Served;
const contexts: BrowserContext[] = [];

beforeAll(async () => {
  app = await serve({ '/': root('dist-e2e/app') }, 4402, '127.0.0.1');
  sub = await serve({ '/some/sub/path/': root('dist-e2e/app') }, 4403, '127.0.0.1');
  browser = await chromium.launch();
});

afterAll(async () => {
  for (const c of contexts) await c.close().catch(() => {});
  await browser?.close();
  await app?.close();
  await sub?.close();
});

async function open(query = '', ctx?: BrowserContext): Promise<Page> {
  const context = ctx ?? (await browser.newContext({ viewport: { width: 1440, height: 900 } }));
  if (!ctx) contexts.push(context);
  const page = await context.newPage();
  await page.goto(`${app.origin}/${query}`);
  await page.locator('.sc-app').waitFor({ timeout: 10_000 });
  return page;
}

const DONE = '.sc-qitem[data-state]:not([data-state="waiting"]):not([data-state="working"]):not([data-state="error"])';

async function addFiles(page: Page, files: string[]) {
  await page.setInputFiles('.sc-app input[type="file"]', files);
  await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(files.length);
}

const groupHead = (page: Page, title: string) =>
  page.locator('.sc-group-head', { has: page.locator('.sc-group-title', { hasText: title }) });

describe('privacy', () => {
  test('a downloaded original carries no GPS, and the size shown is the size saved', async () => {
    // The sample photo with a GPS Exif block added right after the start of the file.
    const sample = new Uint8Array(await readFile(JPG));
    const exif = Uint8Array.from(exifSegment(1));
    const withGps = new Uint8Array(sample.length + exif.length);
    withGps.set(sample.subarray(0, 2));
    withGps.set(exif, 2);
    withGps.set(sample.subarray(2), 2 + exif.length);
    expect(bytesContain(withGps, GPS_TEXT)).toBe(true);

    // Keep the format and allow a big file, so the original is passed through rather than re-encoded.
    const page = await open('?format=auto');
    await page.setInputFiles('.sc-app input[type="file"]', [{ name: 'gps.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(withGps) }]);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download all (ZIP)' }).click(),
    ]);
    const zip = await JSZip.loadAsync(await readFile((await download.path())!));
    const names = Object.keys(zip.files);
    expect(names).toHaveLength(1);
    const out = await zip.files[names[0]].async('uint8array');
    expect(bytesContain(out, GPS_TEXT)).toBe(false);
    expect(bytesContain(out, 'Canon')).toBe(false);
    expect(out.length).toBeLessThan(withGps.length);
    expect(out.length).toBeGreaterThan(sample.length * 0.9); // the original picture, not a re-encode
    // The embed's after-save prompt is not part of the full app.
    expect(await page.locator('.sc-after-save').count()).toBe(0);
    expect(await page.getByText('Star Scalir on GitHub').count()).toBe(0);
    await page.close();
  });
});

describe('decoders', () => {
  test("a WebP is opened with the browser's own decoder", async () => {
    const page = await open();
    const webp = await page.evaluate(async () => {
      const c = new OffscreenCanvas(64, 48);
      const g = c.getContext('2d')!;
      g.fillStyle = 'rgb(200,30,30)'; g.fillRect(0, 0, 64, 48);
      const b = await c.convertToBlob({ type: 'image/webp', quality: 0.9 });
      return Array.from(new Uint8Array(await b.arrayBuffer()));
    });
    await page.setInputFiles('.sc-app input[type="file"]', [{ name: 'red.webp', mimeType: 'image/webp', buffer: Buffer.from(webp) }]);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(1);
    expect(await page.locator('.sc-qitem[data-state="error"]').count()).toBe(0);
    await page.close();
  });
});

describe('offline', () => {
  // The app is a PWA: once its worker has installed, a reload with no network still opens it.
  for (const [label, base] of [['at the root', () => `${app.origin}/`], ['under a sub-path', () => `${sub.origin}/some/sub/path/`]] as const) {
    test(`opens offline ${label}`, async () => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      contexts.push(context);
      const page = await context.newPage();
      await page.goto(base());
      await page.locator('.sc-app').waitFor({ timeout: 10_000 });
      await page.evaluate(() => navigator.serviceWorker.ready);
      await context.setOffline(true);
      await page.reload();
      await page.locator('.sc-app h1').waitFor({ timeout: 10_000 });
      expect(await page.locator('h1').count()).toBe(1);
      await context.setOffline(false);
    });
  }
});

describe('full app', () => {
  test('app.scalir.org is noindex with a canonical to scalir.org', async () => {
    const page = await open();
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://scalir.org/');
    expect(await page.title()).toBe('Scalir app: bulk image optimiser');
    // One h1 for the app, and the brand goes back to the site.
    expect(await page.locator('h1').count()).toBe(1);
    const brand = page.getByRole('link', { name: /back to scalir\.org/i });
    expect(await brand.getAttribute('href')).toBe('https://scalir.org');
  });

  test('starts from the URL', async () => {
    const page = await open('?goal=social&format=png');
    const pill = (label: string) => page.locator('.sc-pill', { hasText: label });
    expect(await pill('Social').getAttribute('aria-pressed')).toBe('true');
    expect(await pill('Website').getAttribute('aria-pressed')).toBe('false');
    // Closed, the group says the format in its summary; open, PNG is the pressed segment.
    expect(await groupHead(page, 'Format and quality').innerText()).toContain('PNG');
    await groupHead(page, 'Format and quality').click();
    const png = page.getByRole('group', { name: 'Save as' }).getByRole('button', { name: 'PNG', exact: true });
    expect(await png.getAttribute('aria-pressed')).toBe('true');
  });

  test('Donate, Save all to folder and Download all sit together in the top bar', async () => {
    const page = await open();
    const donate = page.getByRole('link', { name: /^Donate/ });
    expect(await donate.getAttribute('href')).toBe(PAYPAL);
    expect(await donate.getAttribute('target')).toBe('_blank');
    expect(await donate.getAttribute('rel')).toContain('noreferrer');
    // Chromium can write to a folder, so Save all to folder shows, directly left of Download all.
    const actions = await page.locator('.sc-topbar-actions > *').evaluateAll((els) =>
      els.map((e) => ({ tag: e.tagName, text: (e.textContent ?? '').trim(), track: e.getAttribute('data-track') })));
    expect(actions).toEqual([
      { tag: 'A', text: 'Donate (opens PayPal in a new tab)', track: null },
      { tag: 'BUTTON', text: 'Save all to folder', track: 'save-folder' },
      { tag: 'BUTTON', text: 'Download all (ZIP)', track: 'download-zip' },
    ]);
    const save = page.getByRole('button', { name: 'Save all to folder' });
    // One primary action per state: with nothing added, the export actions are not shown at all.
    expect(await save.count()).toBe(0);
    // It has left the queue pane, and comes on once there are finished files.
    await addFiles(page, [JPG]);
    expect(await page.locator('.sc-pane--queue').getByRole('button', { name: 'Save all to folder' }).count()).toBe(0);
    await expect.poll(() => save.isEnabled()).toBe(true);
  });

  test('settings groups open and close with the keyboard', async () => {
    const page = await open();
    // Size starts open (the purpose is above the work, in its own band); the rest start folded,
    // each with its summary.
    expect(await groupHead(page, 'Size').getAttribute('aria-expanded')).toBe('true');
    expect(await page.locator('.sc-purpose').getByRole('button', { name: 'Website' }).getAttribute('aria-pressed')).toBe('true');
    await page.locator('.sc-purpose').getByRole('button', { name: 'Email' }).click();
    expect(await page.locator('.sc-purpose').getByRole('button', { name: 'Email' }).getAttribute('aria-pressed')).toBe('true');
    await groupHead(page, 'Size').click(); // fold it, so the loop below opens each one in turn
    for (const title of ['Size', 'Format and quality', 'File names', 'My presets']) {
      const head = groupHead(page, title);
      expect(await head.getAttribute('aria-expanded')).toBe('false');
      expect((await head.locator('.sc-group-sum').innerText()).trim().length).toBeGreaterThan(0);
      const body = page.locator(`#${await head.getAttribute('aria-controls')}`);
      expect(await body.isVisible()).toBe(false);

      await head.focus();
      await page.keyboard.press('Enter');
      expect(await head.getAttribute('aria-expanded')).toBe('true');
      expect(await body.isVisible()).toBe(true);

      await page.keyboard.press('Space');
      expect(await head.getAttribute('aria-expanded')).toBe('false');
      expect(await body.isVisible()).toBe(false);
    }
    // Tab moves from one folded group to the next.
    await groupHead(page, 'Size').focus();
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement?.querySelector('.sc-group-title')?.textContent);
    expect(focused).toBe('Format and quality');
  });

  test('choosing a queue item shows it in compare', async () => {
    const page = await open();
    await addFiles(page, [JPG, PNG]);
    const items = page.locator('.sc-qitem');
    expect(await items.nth(0).getAttribute('aria-current')).toBe('true');
    expect(await items.nth(1).getAttribute('aria-current')).toBeNull();
    expect(await items.nth(0).getAttribute('aria-pressed')).toBeNull();
    const heading = page.locator('.sc-pane--compare h2');
    expect(await heading.innerText()).toContain('konigssee');

    await items.nth(1).click();
    expect(await items.nth(1).getAttribute('aria-current')).toBe('true');
    expect(await items.nth(0).getAttribute('aria-current')).toBeNull();
    expect(await heading.innerText()).toContain('product-cutout');
    expect(await page.locator('.sc-pane--compare').innerText()).toContain('2 of 2');
    await page.getByRole('img', { name: 'Original: product-cutout.png' }).waitFor();

    // The saving sits in its own right-hand column on the figures' line: "45%" on screen, read
    // as "45% smaller"; each row's meta is one line.
    const metas = await page.locator('.sc-qmeta').evaluateAll((els) => els.map((e) => ({
      text: e.textContent, lines: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)),
      saveRight: Math.round(e.querySelector('.sc-qsave')!.getBoundingClientRect().right), right: Math.round(e.getBoundingClientRect().right),
    })));
    for (const m of metas) {
      expect(m.text).toMatch(/\d+% smaller$/);
      expect(m.lines).toBe(1);
      expect(m.saveRight).toBe(m.right);
    }
  });

  test('the queue is one Tab stop, and the arrow keys move through it', async () => {
    const page = await open();
    await addFiles(page, [JPG, PNG, JPG]);
    const items = page.locator('.sc-qitem');
    const tabIndexes = () => items.evaluateAll((els) => els.map((e) => e.getAttribute('tabindex')));
    const focusedIndex = () => page.evaluate(() => [...document.querySelectorAll('.sc-qitem')].indexOf(document.activeElement as Element));
    expect(await tabIndexes()).toEqual(['0', '-1', '-1']);

    // Tab from Clear (the last control above a short list: Sort shows from eight files) lands on
    // the current row, and the next Tab leaves the list.
    await page.getByRole('button', { name: 'Clear the queue' }).focus();
    await page.keyboard.press('Tab');
    expect(await focusedIndex()).toBe(0);
    await page.keyboard.press('ArrowDown');
    expect(await focusedIndex()).toBe(1);
    expect(await items.nth(1).getAttribute('aria-current')).toBe('true');
    expect(await tabIndexes()).toEqual(['-1', '0', '-1']);
    await page.keyboard.press('End');
    expect(await focusedIndex()).toBe(2);
    await page.keyboard.press('Home');
    expect(await focusedIndex()).toBe(0);
    await page.keyboard.press('ArrowUp'); // already first: stays
    expect(await focusedIndex()).toBe(0);
    await page.keyboard.press('Tab');
    expect(await focusedIndex()).toBe(-1);
    expect(await page.evaluate(() => document.activeElement?.closest('.sc-qitem'))).toBeNull();
  });

  test('Clear asks first: Cancel and Escape keep the queue, confirming empties it', async () => {
    const page = await open();
    const clear = page.locator('.sc-pane--queue .sc-pane-head').getByRole('button', { name: 'Clear the queue' });
    const dialog = page.getByRole('dialog', { name: 'Clear the queue?' });
    const items = page.locator('.sc-qitem');
    // Nothing to clear yet: with an empty queue the queue column is not shown at all.
    expect(await clear.isVisible()).toBe(false);

    await addFiles(page, [JPG, PNG]);
    expect(await clear.isEnabled()).toBe(true);

    // Cancel: the default button keeps the queue, and focus goes back to Clear.
    await clear.click();
    await dialog.waitFor();
    expect(await dialog.innerText()).toContain("This removes all 2 images and their results. Your original files aren't affected.");
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('Cancel');
    await page.keyboard.press('Enter');
    await expect.poll(() => dialog.isVisible()).toBe(false);
    expect(await items.count()).toBe(2);
    expect(await clear.evaluate((el) => el === document.activeElement)).toBe(true);

    // Escape cancels too.
    await clear.click();
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await expect.poll(() => dialog.isVisible()).toBe(false);
    expect(await items.count()).toBe(2);
    expect(await clear.evaluate((el) => el === document.activeElement)).toBe(true);

    // Confirming empties the queue, with no notice to undo; the queue column is then gone and focus is on Choose files.
    await clear.click();
    await dialog.getByRole('button', { name: 'Clear the queue' }).click();
    await expect.poll(() => items.count()).toBe(0);
    expect(await dialog.isVisible()).toBe(false);
    expect(await page.locator('.sc-app .sc-notice').count()).toBe(0);
    expect(await page.getByRole('button', { name: 'Undo' }).count()).toBe(0);
    expect(await clear.isVisible()).toBe(false);
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('Choose files');
  });

  test('analytics: data-track buttons fire, and compare-opened only on a chosen image', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    contexts.push(context);
    // Umami never loads on this host; a stub records what would be sent.
    await context.addInitScript(() => {
      const w = window as unknown as { __ev: string[]; umami: unknown };
      w.__ev = [];
      w.umami = { track: (e: unknown) => { if (typeof e === 'string') w.__ev.push(e); } };
    });
    const page = await open('', context);
    const ev = () => page.evaluate(() => (window as unknown as { __ev: string[] }).__ev);
    await addFiles(page, [JPG, PNG, JPG]);
    const count = async (name: string) => (await ev()).filter((e) => e === name).length;

    // Up and Down through the list is browsing, not opening.
    await page.locator('.sc-qitem').nth(0).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    expect(await count('compare-opened')).toBe(0);
    await page.locator('.sc-qitem').nth(0).click();
    expect(await count('compare-opened')).toBe(1);
    await page.locator('.sc-qitem').nth(0).click(); // already open
    expect(await count('compare-opened')).toBe(1);

    // A goal pill carries data-track="preset"; Download all carries data-track="download-zip".
    await page.locator('.sc-pill', { hasText: 'Email' }).click();
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(3);
    await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
    await expect.poll(() => count('download-zip')).toBe(1);
    expect(await count('preset')).toBe(1);
  });

  test('the divider handle is a slider that moves with the keyboard and the pointer', async () => {
    const page = await open();
    await addFiles(page, [JPG]);
    const pane = page.locator('.sc-pane--compare');
    const handle = pane.getByRole('slider', { name: 'Before and after divider' });
    const after = pane.locator('.sc-cmp-after');
    const line = pane.locator('.sc-cmp-divider');
    await after.waitFor();
    // The range input and its caption are gone; the handle is the one control.
    // (The pane's only range is this image's quality, folded away under Adjust quality.)
    expect(await pane.locator('input[type="range"]:visible').count()).toBe(0);
    expect(await pane.getByText('Move the before and after divider').count()).toBe(0);
    expect(await handle.getAttribute('tabindex')).toBe('0');
    expect(await handle.getAttribute('aria-valuemin')).toBe('0');
    expect(await handle.getAttribute('aria-valuemax')).toBe('100');
    expect(await handle.getAttribute('aria-valuenow')).toBe('50');
    expect(await handle.getAttribute('aria-valuetext')).toBe('Showing 50% original');

    const now = () => handle.getAttribute('aria-valuenow');
    const clip = /inset\(0(?:px)? 0(?:px)? 0(?:px)? (\d+)%\)/;
    await handle.focus();
    // A visible ring from the focus tokens.
    expect(await handle.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
    await page.keyboard.press('ArrowRight');
    expect(await now()).toBe('55');
    await page.keyboard.press('ArrowUp');
    expect(await now()).toBe('60');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowDown');
    expect(await now()).toBe('50');
    await page.keyboard.press('PageUp');
    expect(await now()).toBe('60');
    await page.keyboard.press('PageDown');
    await page.keyboard.press('PageDown');
    expect(await now()).toBe('40');
    await page.keyboard.press('End');
    expect(await now()).toBe('100');
    await page.keyboard.press('ArrowRight'); // already at the end: stays
    expect(await now()).toBe('100');
    await page.keyboard.press('Home');
    expect(await now()).toBe('0');
    expect(await handle.getAttribute('aria-valuetext')).toBe('Showing 0% original');
    // The after image is clipped from the left edge to the divider.
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    expect(await now()).toBe('20');
    expect(clip.exec((await after.getAttribute('style')) ?? '')?.[1]).toBe('20');
    expect(await line.getAttribute('style')).toContain('left: 20%');

    // The handle's target is at least 44 px, and it stays whole inside the frame at the ends.
    const frameBox = (await pane.locator('.sc-cmp-frame').boundingBox())!;
    const reach = await handle.evaluate((el) => { const s = getComputedStyle(el, '::before'); return [parseFloat(s.width), parseFloat(s.height)]; });
    expect(Math.min(...reach)).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Home');
    expect((await handle.boundingBox())!.x).toBeGreaterThanOrEqual(frameBox.x);

    // And by pointer: a press anywhere on the frame moves the divider there.
    await page.mouse.click(frameBox.x + frameBox.width * 0.75, frameBox.y + frameBox.height / 4);
    expect(await now()).toBe('75');
  });

  test('on a phone, a swipe on the picture scrolls the page and a tap moves the divider', async () => {
    const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
    contexts.push(context);
    const page = await open('', context);
    await addFiles(page, [JPG]);
    const frame = page.locator('.sc-pane--compare .sc-cmp-frame');
    const handle = page.getByRole('slider', { name: 'Before and after divider' });
    await frame.scrollIntoViewIfNeeded();
    const box = (await frame.boundingBox())!;
    const startY = await page.evaluate(() => scrollY);

    // A finger pressed on the picture and drawn 150 px up (raw touch events, as a phone sends them).
    const cdp = await context.newCDPSession(page);
    const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 15 }] });
      await page.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // The photo is now on the first screen and the page is short, so the page can only scroll part of the swipe.
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(startY + 40);
    expect(await handle.getAttribute('aria-valuenow')).toBe('50');
    // The frame and the handle still leave vertical swipes to the page.
    expect(await frame.evaluate((el) => getComputedStyle(el).touchAction)).toBe('pan-y');

    // A tap at three quarters moves the divider there.
    const now = (await frame.boundingBox())!;
    await page.touchscreen.tap(now.x + now.width * 0.75, now.y + now.height / 2);
    await expect.poll(() => handle.getAttribute('aria-valuenow')).toBe('75');
  });

  test('saved presets survive a reload', async () => {
    const page = await open();
    await groupHead(page, 'My presets').click();
    await page.getByLabel('Preset name').fill('Shop products');
    await page.getByRole('button', { name: 'Save these settings' }).click();
    await page.locator('.sc-preset', { hasText: 'Shop products' }).waitFor();

    await page.reload();
    await page.locator('.sc-app').waitFor();
    expect(await groupHead(page, 'My presets').innerText()).toContain('1 saved');
    await groupHead(page, 'My presets').click();
    await page.locator('.sc-preset', { hasText: 'Shop products' }).waitFor();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('scalir:presets:v1') ?? '[]'));
    expect(saved.map((p: { name: string }) => p.name)).toEqual(['Shop products']);
  });
});
