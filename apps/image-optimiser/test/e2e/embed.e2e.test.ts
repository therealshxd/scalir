// The embed bundle in a real browser, built as the site will load it: dist-e2e/embed served under
// /apps/image-optimiser/ on the embed host (http://localhost:4401), and the full app on its own
// origin (http://127.0.0.1:4402). test:e2e builds both first, pointing the bundle at that full app.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { serve, type Served } from './serve';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const JPG = root('samples/konigssee.jpg');
const FULL_APP = 'http://127.0.0.1:4402/';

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

async function open(query = '', ctx?: BrowserContext): Promise<Page> {
  const context = ctx ?? (await browser.newContext());
  if (!ctx) contexts.push(context);
  const page = await context.newPage();
  await page.goto(`${host.origin}/embed-host.html${query}`);
  await page.locator('#slot .scalir-tool').waitFor({ timeout: 10_000 });
  return page;
}

const DONE = '.sc-lrow[data-state]:not([data-state="waiting"]):not([data-state="working"]):not([data-state="error"])';

describe('embed bundle', () => {
  test('mount replaces the shell and never renders an h1', async () => {
    const page = await open();
    expect(await page.locator('#slot .shell').count()).toBe(0);
    expect(await page.locator('#slot').innerText()).not.toContain('Loading the image optimiser');
    expect(await page.locator('#slot .scalir-tool').count()).toBe(1);
    expect(await page.locator('#slot .scalir-tool').getAttribute('id')).toBe('tool');
    expect(await page.locator('#slot h1').count()).toBe(0);
    // The page's own h1 is still the only one.
    expect(await page.locator('h1').count()).toBe(1);
  });

  test('a dropped JPG runs and can be downloaded', async () => {
    const page = await open();
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
    const zip = page.getByRole('button', { name: 'Download all (ZIP)' });
    await expect.poll(() => zip.isEnabled(), { timeout: 20_000 }).toBe(true);
  });

  test('the after-save prompt shows only after a save, is dismissible, and reports its clicks', async () => {
    const page = await open();
    const prompt = page.locator('.sc-after-save');
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
    expect(await prompt.count()).toBe(0); // optimised, not yet saved
    const download = page.getByRole('button', { name: /^Download / }).filter({ hasNotText: 'ZIP' }).first();
    const [dl] = await Promise.all([page.waitForEvent('download'), download.click()]);
    expect(dl.suggestedFilename()).toBeTruthy();
    await prompt.waitFor();
    const links = prompt.getByRole('link');
    expect(await links.allInnerTexts()).toEqual(['Open the full app', 'Star Scalir on GitHub', 'Shad Digital']);
    for (const l of await links.all()) {
      expect(await l.getAttribute('target')).toBe('_blank');
      expect(await l.getAttribute('rel')).toContain('noopener');
    }
    expect(await links.nth(1).getAttribute('href')).toBe('https://github.com/therealshxd/scalir');
    expect(await links.nth(2).getAttribute('href')).toBe('https://shad.digital');
    // Clicks are reported (the new tab is not needed: stop the navigation).
    await page.context().route('**/*', (r) => r.abort());
    for (const l of await links.all()) await l.click({ modifiers: ['Control'] }).catch(() => {});
    const events = (await page.evaluate(() => (window as unknown as { __events: { event: string }[] }).__events)).map((e) => e.event);
    expect(events).toEqual(expect.arrayContaining(['after-save-full-app', 'after-save-github', 'after-save-shad-digital']));
    await page.context().unroute('**/*');
    await prompt.getByRole('button', { name: 'Dismiss this message' }).click();
    expect(await prompt.count()).toBe(0);
  });

  test('the after-save prompt leaves out the full app link when the full app is hidden', async () => {
    const page = await open('?fullapp=0');
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
    const zip = page.getByRole('button', { name: 'Download all (ZIP)' });
    await expect.poll(() => zip.isEnabled(), { timeout: 20_000 }).toBe(true);
    await Promise.all([page.waitForEvent('download'), zip.click()]);
    await page.locator('.sc-after-save').waitFor();
    expect(await page.locator('.sc-after-save').getByRole('link').allInnerTexts()).toEqual(['Star Scalir on GitHub', 'Shad Digital']);
  });

  test('thumbnails fill their frame (cover, centred) and the headline total matches the total row', async () => {
    const page = await open();
    await page.setInputFiles('.scalir-tool input[type="file"]', [
      JPG,
      fileURLToPath(new URL('../../samples/portrait.heic', import.meta.url)),
    ]);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 40_000 }).toBe(2);
    // The picture is exactly as big as its frame, so object-fit: cover crops the middle of the image
    // (a tall portrait keeps its face), never a centred, overflowing img.
    for (const thumb of await page.locator('.sc-thumb--filled').all()) {
      const box = await thumb.boundingBox();
      const img = await thumb.locator('img').boundingBox();
      expect(Math.round(img!.height)).toBe(Math.round(box!.height));
      expect(Math.round(img!.width)).toBe(Math.round(box!.width));
    }
    // One figure, one rounding: the counting headline lands on the total row's number.
    await page.waitForTimeout(1200);
    const head = (await page.locator('.sc-total-after').innerText()).trim();
    const row = (await page.locator('.sc-lrow-total .sc-fig').nth(1).innerText()).trim();
    expect(head).toBe(row);
  });

  test('the headline total lands on the rows\' figure even when animation frames never run', async () => {
    const context = await browser.newContext();
    contexts.push(context);
    // A hidden or throttled tab runs no animation frames: the count must still finish.
    await context.addInitScript(() => { window.requestAnimationFrame = () => 0; });
    const page = await open('', context);
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await expect.poll(() => page.locator(DONE).count(), { timeout: 20_000 }).toBe(1);
    const rowKb = parseFloat((await page.locator('.sc-lrow .sc-after .sc-fig').first().innerText()).replace(/[^\d.]/g, ''));
    await expect.poll(async () => (await page.locator('.sc-total-after').innerText()).trim(), { timeout: 5_000 })
      .toBe(`${(rowKb / 1024).toFixed(2)} MB`);
  });

  test('a long file name keeps its extension when it is cut short', async () => {
    const page = await open();
    await page.setInputFiles('.scalir-tool input[type="file"]', {
      name: 'a-really-quite-long-holiday-photo-name-from-the-summer-trip-2026.jpg',
      mimeType: 'image/jpeg',
      buffer: await readFile(JPG),
    });
    await expect.poll(() => page.locator(DONE).count(), { timeout: 20_000 }).toBe(1);
    const name = page.locator('.sc-name-out .sc-fname').first();
    expect(await name.getAttribute('title')).toContain('summer-trip-2026');
    const tail = await page.locator('.sc-name-out .sc-fname-tail').first().boundingBox();
    const box = await name.boundingBox();
    expect(tail!.x + tail!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
    expect(await page.locator('.sc-name-out .sc-fname-tail').first().innerText()).toMatch(/\.webp$/);
  });

  test('in the compare dialog the divider handle is the slider, and moves with the keyboard', async () => {
    const page = await open();
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
    await page.getByRole('button', { name: /^Compare/ }).first().click();
    const dialog = page.locator('dialog.sc-cmp');
    const handle = dialog.getByRole('slider', { name: 'Before and after divider' });
    await handle.waitFor();
    // No range input under the picture any more.
    expect(await dialog.getByText('Move the before and after divider').count()).toBe(0);
    expect(await handle.getAttribute('aria-valuenow')).toBe('50');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    expect(await handle.getAttribute('aria-valuenow')).toBe('45');
    expect(await handle.getAttribute('aria-valuetext')).toBe('Showing 45% original');
    // Escape still closes the dialog, from the handle too.
    await page.keyboard.press('Escape');
    await expect.poll(() => dialog.count()).toBe(0);
  });

  test('a ZIP that cannot be made says what went wrong and what to do', async () => {
    const page = await open();
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    const zip = page.getByRole('button', { name: 'Download all (ZIP)' });
    await expect.poll(() => zip.isEnabled(), { timeout: 20_000 }).toBe(true);
    // The ZIP code is loaded on first use; here it cannot be (a dropped connection, or a deploy
    // that removed the old chunk).
    await page.route('**/assets/jszip*', (r) => r.abort());
    await zip.click();
    const notice = page.locator('.scalir-tool [role="status"] .sc-notice--error');
    await expect.poll(() => notice.innerText(), { timeout: 10_000 })
      .toBe('Could not make the ZIP. Try again, or download the files one by one.');
    // The files are still there to download one by one.
    expect(await page.locator('.sc-lrow').count()).toBe(1);
  });

  test('starts on the page settings: PNG at full size', async () => {
    const page = await open('?format=png&settings=' + encodeURIComponent('{"maxDim":100000,"maxMB":10}'));
    const format = page.getByRole('button', { name: 'PNG', exact: true });
    expect(await format.getAttribute('aria-pressed')).toBe('true');
    await page.getByText('Full size, under 10 MB each, saved as PNG.').waitFor();
  });

  test('starts on the page goal and format', async () => {
    const page = await open('?goal=email&format=jpeg');
    const goal = page.locator('.scalir-tool button.sc-pill', { hasText: 'Email' });
    const format = page.getByRole('button', { name: 'JPG', exact: true });
    expect(await goal.getAttribute('aria-pressed')).toBe('true');
    expect(await format.getAttribute('aria-pressed')).toBe('true');
    expect(
      await page.locator('.scalir-tool button.sc-pill', { hasText: 'Website' }).getAttribute('aria-pressed'),
    ).toBe('false');
  });

  test('sample photos run', async () => {
    const page = await open();
    await page.getByRole('button', { name: 'Try with sample photos' }).click();
    await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(4);
    expect(await page.locator('.sc-lrow[data-state="error"]').count()).toBe(0);
    const events = await page.evaluate(() => (window as unknown as { __events: { event: string }[] }).__events);
    expect(events.map((e) => e.event)).toContain('sample-photos');
  });

  test('initialFiles are processed on mount', async () => {
    const page = await open('?initial=1');
    expect(await page.locator('.sc-lrow[data-state]').count()).toBe(1);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
  });

  test('persist false leaves localStorage untouched', async () => {
    const page = await open();
    const keys = () =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('scalir:')));
    await page.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    await page.getByRole('button', { name: 'PNG', exact: true }).click();
    await page.getByRole('button', { name: 'Fine-tune' }).click();
    await page.waitForTimeout(500);
    expect(await keys()).toEqual([]);

    // The same steps with persist on do write, so the check above can see a write.
    const saved = await open('?persist=1');
    await saved.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    await saved.getByRole('button', { name: 'PNG', exact: true }).click();
    await expect
      .poll(() => saved.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('scalir:'))))
      .toContain('scalir:settings:v1');
  });

  test('Launch full app without files links with goal and format', async () => {
    const page = await open();
    const link = page.getByRole('link', { name: 'Launch full app' });
    expect(await link.getAttribute('href')).toBe(`${FULL_APP}?goal=web&format=webp`);

    // A plain click opens that URL in a new tab (the handover with files comes later).
    const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
    await popup.waitForURL(`${FULL_APP}?goal=web&format=webp`);
    expect(popup.url()).toBe(`${FULL_APP}?goal=web&format=webp`);
    const events = await page.evaluate(() => (window as unknown as { __events: { event: string }[] }).__events);
    expect(events.filter((e) => e.event === 'open-full-app')).toEqual([
      { event: 'open-full-app', data: { outcome: 'link' } },
    ]);

    // It follows the visitor's choices.
    await page.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    expect(await link.getAttribute('href')).toBe(`${FULL_APP}?goal=email&format=jpeg`);

    const hidden = await open('?fullapp=0');
    expect(await hidden.getByRole('link', { name: 'Launch full app' }).count()).toBe(0);
  });

  // Payload sends null for an empty optional field: every option then takes its default.
  test('null options fall back to their defaults', async () => {
    const page = await open('?nulls=1');
    expect(await page.locator('#slot .scalir-tool').getAttribute('id')).toBe('tool');
    expect(
      await page.locator('.scalir-tool button.sc-pill', { hasText: 'Website' }).getAttribute('aria-pressed'),
    ).toBe('true');
    const link = page.getByRole('link', { name: 'Launch full app' });
    expect(await link.getAttribute('href')).toBe(`${FULL_APP}?goal=web&format=webp`);
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
    // No settings or presets are written (persist is off). The converted tally is the one thing kept,
    // under its own key (see tracker.e2e.test.ts).
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('scalir:')))).toEqual(['scalir:converted:v1']);
  });

  // A CMS can hand over a string or a number where a boolean belongs: only true and false count.
  test('persist and showFullApp take only real booleans', async () => {
    const page = await open('?badbools=1');
    // showFullApp: 0 is not false, so the link shows (the default).
    expect(await page.getByRole('link', { name: 'Launch full app' }).count()).toBe(1);
    // persist: 'true' is not true, so nothing is saved (the default).
    await page.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    await page.getByRole('button', { name: 'PNG', exact: true }).click();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('scalir:')))).toEqual([]);
  });

  test('a fullAppUrl that is not an absolute http(s) URL falls back to the default', async () => {
    for (const bad of ['/apps/full/', 'app.scalir.org', 'javascript:alert(1)', 'ftp://127.0.0.1:4402/']) {
      const page = await open(`?fullappurl=${encodeURIComponent(bad)}`);
      const link = page.getByRole('link', { name: 'Launch full app' });
      expect(await link.getAttribute('href'), bad).toBe(`${FULL_APP}?goal=web&format=webp`);
      await page.close();
    }
    // A good one is used as given.
    const page = await open(`?fullappurl=${encodeURIComponent('https://app.example.test/tool/')}`);
    expect(await page.getByRole('link', { name: 'Launch full app' }).getAttribute('href')).toBe(
      'https://app.example.test/tool/?goal=web&format=webp',
    );
  });

  test('a track that throws does not stop a run', async () => {
    const page = await open('?track=throw');
    await page.locator('.scalir-tool button.sc-pill', { hasText: 'Email' }).click();
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
    expect(await page.locator('.sc-lrow[data-state="error"]').count()).toBe(0);
    const events = await page.evaluate(() => (window as unknown as { __events: { event: string }[] }).__events);
    expect(events.map((e) => e.event)).toEqual(expect.arrayContaining(['goal', 'images-added', 'optimise']));
  });

  test('no request carries image bytes', async () => {
    const context = await browser.newContext();
    contexts.push(context);
    const seen: { url: string; method: string; body: number }[] = [];
    context.on('request', (r) => {
      seen.push({ url: r.url(), method: r.method(), body: r.postDataBuffer()?.length ?? 0 });
    });
    const page = await open('', context);
    await page.setInputFiles('.scalir-tool input[type="file"]', JPG);
    await page.locator('.sc-lrow', { hasText: '% smaller' }).first().waitFor({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
    await page.waitForTimeout(500);

    expect(seen.length).toBeGreaterThan(0);
    for (const r of seen) {
      if (r.method === 'POST' || r.method === 'PUT') expect(r.body, `${r.method} ${r.url}`).toBe(0);
      const u = new URL(r.url);
      if (u.protocol === 'http:' || u.protocol === 'https:') expect(u.origin, r.url).toBe(host.origin);
    }
  });

  test('destroy removes the tool, its styles and its drop listeners', async () => {
    const page = await open();
    // A file dragged over the page is taken by the embed while it is mounted.
    const dragOver = () =>
      page.evaluate(() => {
        const dt = new DataTransfer();
        dt.items.add(new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
        const e = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true });
        document.body.dispatchEvent(e);
        return e.defaultPrevented;
      });
    expect(await dragOver()).toBe(true);
    expect(await page.locator('head style').count()).toBeGreaterThan(0);

    await page.evaluate(() => (window as unknown as { __embed: { destroy(): void } }).__embed.destroy());

    expect(await page.locator('.scalir-tool').count()).toBe(0);
    expect(await page.locator('#slot').innerHTML()).toBe('');
    expect(await page.locator('style').count()).toBe(0);
    expect(await dragOver()).toBe(false);
  });
});
