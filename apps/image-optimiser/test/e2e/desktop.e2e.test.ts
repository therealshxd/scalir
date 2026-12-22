// The desktop app's page under the policy Tauri really sends. At build time Tauri gives each
// <style> in the page a nonce and adds it to style-src, and a nonce switches 'unsafe-inline' off:
// that blocks the stylesheet the tool adds as it starts, so the app opens unstyled. This repeats
// that step from tauri.conf.json (it is not a webview: the installer still needs a try on Windows).
import { afterAll, beforeAll, expect, test } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { serve, type Served } from './serve';
import { PDFDocument } from '@cantoo/pdf-lib';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));
const DONE = '.sc-qitem[data-state]:not([data-state="waiting"]):not([data-state="working"]):not([data-state="error"])';
const security = JSON.parse(readFileSync(root('src-tauri/tauri.conf.json'), 'utf8')).app.security;

/** The page and policy as Tauri serves them (tauri-utils html.rs, tauri manager/mod.rs). */
function asTauriServes(html: string): { body: string; csp: string } {
  const off = security.dangerousDisableAssetCspModification ?? false;
  const mayModify = off === false || (Array.isArray(off) && !off.includes('style-src'));
  if (!mayModify || !/<style\b/.test(html)) return { body: html, csp: security.csp };
  return {
    body: html.replace(/<style\b/g, '<style nonce="1"'),
    csp: security.csp.replace('style-src', "style-src 'nonce-1'"),
  };
}

let browser: Browser;
let app: Served;

beforeAll(async () => {
  app = await serve({ '/': root('dist-e2e/app') }, 4402, '127.0.0.1');
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  await app?.close();
});

test('the desktop app is styled, converts and saves under its own policy', async () => {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const blocked: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) blocked.push(m.text()); });
  await page.route(`${app.origin}/`, async (route) => {
    const response = await route.fetch();
    const { body, csp } = asTauriServes(await response.text());
    await route.fulfill({ response, body, headers: { ...response.headers(), 'content-security-policy': csp } });
  });

  await page.goto(`${app.origin}/`);
  await page.locator('.sc-app').waitFor();
  await page.setInputFiles('.sc-app input[type="file"]', [root('samples/konigssee.jpg'), root('samples/portrait.heic')]);
  await expect.poll(() => page.locator(DONE).count(), { timeout: 30_000 }).toBe(2);

  expect(blocked).toEqual([]);
  expect(await page.locator('.sc-app').evaluate((el) => getComputedStyle(el).getPropertyValue('--sc-surface-ground').trim())).not.toBe('');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /ZIP/ }).first().click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  await context.close();
});

test('the PDF tool loads its engine and compresses under the same policy', async () => {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 }, serviceWorkers: 'block' });
  const page = await context.newPage();
  const blocked: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) blocked.push(m.text()); });
  // The policy on the page and, to be strict, on the worker scripts as well.
  await page.route((u) => u.origin === app.origin && (u.pathname === '/' || u.pathname.endsWith('.js')), async (route) => {
    const response = await route.fetch();
    const isPage = new URL(route.request().url()).pathname === '/';
    const { body, csp } = isPage ? asTauriServes(await response.text()) : { body: await response.text(), csp: security.csp };
    await route.fulfill({ response, body, headers: { ...response.headers(), 'content-security-policy': csp } });
  });

  await page.goto(`${app.origin}/?tool=pdf`);
  await page.locator('.sc-app').waitFor();
  const d = await PDFDocument.create();
  d.addPage([595, 842]).drawImage(await d.embedJpg(readFileSync(root('samples/konigssee.jpg'))), { x: 50, y: 400, width: 495, height: 241 });
  await page.setInputFiles('.sc-app input[type="file"]', [{ name: 'a.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await d.save()) }]);
  await expect.poll(() => page.locator('.sc-qitem[data-state="ok"]').count(), { timeout: 30_000 }).toBe(1);
  await expect.poll(() => page.locator('.sc-pdf-pages img').count(), { timeout: 15_000 }).toBe(2);
  expect(blocked).toEqual([]);
  await context.close();
});

test('Organise pages merges two PDFs and builds the file under the same policy', async () => {
  const context = await browser.newContext({ viewport: { width: 1100, height: 800 }, serviceWorkers: 'block', acceptDownloads: true });
  const page = await context.newPage();
  const blocked: string[] = [];
  page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) blocked.push(m.text()); });
  await page.route((u) => u.origin === app.origin && (u.pathname === '/' || u.pathname.endsWith('.js')), async (route) => {
    const response = await route.fetch();
    const isPage = new URL(route.request().url()).pathname === '/';
    const { body, csp } = isPage ? asTauriServes(await response.text()) : { body: await response.text(), csp: security.csp };
    await route.fulfill({ response, body, headers: { ...response.headers(), 'content-security-policy': csp } });
  });

  await page.goto(`${app.origin}/?tool=pdf&job=pages`);
  await page.locator('.sc-app').waitFor();
  const make = async (n: number) => { const d = await PDFDocument.create(); for (let i = 0; i < n; i++) d.addPage([300, 400]); return Buffer.from(await d.save()); };
  await page.setInputFiles('.sc-app input[type="file"]', [
    { name: 'a.pdf', mimeType: 'application/pdf', buffer: await make(2) },
    { name: 'b.pdf', mimeType: 'application/pdf', buffer: await make(1) },
  ]);
  await expect.poll(() => page.locator('.sc-pgrid [role="option"]').count(), { timeout: 30_000 }).toBe(3);
  await expect.poll(() => page.locator('.sc-pgrid img').count(), { timeout: 15_000 }).toBe(3);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.sc-topbar-actions .sc-btn--primary').click()]);
  expect(download.suggestedFilename()).toBe('merged.pdf');
  expect((await PDFDocument.load(readFileSync((await download.path())!))).getPageCount()).toBe(3);
  expect(blocked).toEqual([]);
  await context.close();
});
