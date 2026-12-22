// The PDF compressor in the full app, built as it ships (dist-e2e/app), in a real browser: the
// switch, a dropped PDF, the result, the password box, and files sorted to the right tool.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { serve, type Served } from './serve';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));

let browser: Browser;
let app: Served;
let photoPdf: Buffer;
let lockedPdf: Buffer;

async function makePdf(password?: string): Promise<Buffer> {
  const d = await PDFDocument.create();
  const img = await d.embedJpg(await readFile(root('samples/konigssee.jpg')));
  const font = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([595, 842]);
  p.drawText('Harbour Bakery brochure', { x: 50, y: 780, size: 20, font });
  p.drawImage(img, { x: 50, y: 400, width: 495, height: 241 });
  // A password to open and nothing else restricted, as most apps save it.
  if (password) d.encrypt({ userPassword: password, ownerPassword: password, permissions: { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } });
  return Buffer.from(await d.save());
}

beforeAll(async () => {
  [photoPdf, lockedPdf] = [await makePdf(), await makePdf('sesame')];
  app = await serve({ '/': root('dist-e2e/app') }, 4402, '127.0.0.1');
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  await app?.close();
});

async function open(query = ''): Promise<Page> {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(`${app.origin}/${query}`);
  await page.locator('.sc-app').waitFor();
  return page;
}

const pdfFile = (name: string, buffer: Buffer) => ({ name, mimeType: 'application/pdf', buffer });

describe('PDF tool', () => {
  test('the switch opens it, and a PDF comes back smaller with page 1 before and after', async () => {
    const page = await open();
    await page.getByRole('button', { name: 'PDFs', exact: true }).click();
    expect(page.url()).toContain('tool=pdf');
    await expect.poll(() => page.getByRole('heading', { name: /Drop PDFs anywhere/ }).count()).toBe(1);
    await expect.poll(() => page.getByText('What is this PDF for?').count()).toBe(1);

    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('brochure.pdf', photoPdf)]);
    await expect.poll(() => page.locator('.sc-qitem[data-state="ok"]').count(), { timeout: 30_000 }).toBe(1);
    await expect.poll(() => page.locator('.sc-pdf-pages img').count(), { timeout: 15_000 }).toBe(2);
    const facts = await page.locator('.sc-pdf-facts').innerText();
    expect(facts).toMatch(/\d+% smaller/);
    expect(await page.locator('.sc-totals').innerText()).toMatch(/1 PDF/);

    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.sc-cmp-dl').click()]);
    expect(download.suggestedFilename()).toBe('brochure.pdf');
    const saved = await readFile((await download.path())!);
    expect(saved.subarray(0, 5).toString()).toBe('%PDF-');
    expect(saved.length).toBeLessThan(photoPdf.length);
    const reopened = await PDFDocument.load(saved);
    expect(reopened.getPageCount()).toBe(1);
  });

  test('a new purpose runs it again', async () => {
    const page = await open('?tool=pdf');
    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('a.pdf', photoPdf)]);
    await expect.poll(() => page.locator('.sc-qitem[data-state="ok"]').count(), { timeout: 30_000 }).toBe(1);
    const email = await page.locator('.sc-pdf-facts .sc-ok').nth(1).innerText();
    await page.getByRole('button', { name: 'Smallest', exact: true }).click();
    await expect.poll(async () => (await page.locator('.sc-pdf-facts .sc-ok').nth(1).innerText().catch(() => email)) !== email, { timeout: 30_000 }).toBe(true);
  });

  test('asks for the password, says when it is wrong, then compresses it', async () => {
    const page = await open('?tool=pdf');
    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('locked.pdf', lockedPdf)]);
    await expect.poll(() => page.getByLabel(/Its password/).count(), { timeout: 30_000 }).toBe(1);
    expect(await page.locator('.sc-qitem').innerText()).toMatch(/Needs its password/);
    await page.getByLabel(/Its password/).fill('wrong');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect.poll(() => page.getByRole('alert').innerText().catch(() => ''), { timeout: 30_000 }).toMatch(/did not open/);
    await page.getByLabel(/Its password/).fill('sesame');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect.poll(() => page.locator('.sc-qitem[data-state="ok"]').count(), { timeout: 30_000 }).toBe(1);
  });

  test('images added on the PDF tool open the image tool', async () => {
    const page = await open('?tool=pdf');
    await page.setInputFiles('.sc-app input[type="file"]', [{ name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await readFile(root('samples/konigssee.jpg')) }]);
    await expect.poll(() => page.getByRole('button', { name: 'Images', exact: true }).getAttribute('aria-pressed')).toBe('true');
    await expect.poll(() => page.locator('.sc-qitem').count(), { timeout: 30_000 }).toBe(1);
    expect(page.url()).not.toContain('tool=pdf');
  });

  test('the licences open as text, not as the app', async () => {
    const page = await open();
    const res = await page.request.get(`${app.origin}/third-party-licences.txt`);
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain('@embedpdf/pdfium');
    expect(await page.getByRole('link', { name: /Open source licences/ }).getAttribute('href')).toBe('third-party-licences.txt');
  });

  test('sends a dropped PDF to the PDF tool and a photo to the image tool', async () => {
    const page = await open();
    await page.setInputFiles('.sc-app input[type="file"]', [
      pdfFile('mixed.pdf', photoPdf),
      { name: 'photo.jpg', mimeType: 'image/jpeg', buffer: await readFile(root('samples/konigssee.jpg')) },
    ]);
    await expect.poll(() => page.locator('.sc-qitem').count(), { timeout: 30_000 }).toBe(1);
    expect(await page.locator('.sc-notice').innerText()).toMatch(/1 PDF went to the PDF tool/);
    await page.getByRole('button', { name: 'PDFs', exact: true }).click();
    await expect.poll(() => page.locator('.sc-qitem[data-state="ok"]').count(), { timeout: 30_000 }).toBe(1);
    expect(await page.locator('.sc-qname').innerText()).toContain('mixed.pdf');
  });
});
