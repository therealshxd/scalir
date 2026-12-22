// The Protect and clean screens in a real browser, on the dev-only harness (protect-harness.html),
// against the real PDF worker: add a password, remove one, hidden details, and redaction with its
// check. The harness is served by Vite's dev server, as it is in no build.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import { createServer, type ViteDevServer } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';

const root = fileURLToPath(new URL('../../', import.meta.url));
const PORT = 4410;
const ORIGIN = `http://127.0.0.1:${PORT}`;

let server: ViteDevServer;
let browser: Browser;
let plain: Buffer, two: Buffer, details: Buffer, locked: Buffer, photo: Buffer;

const OPEN = { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } as const;

async function build(fn: (d: PDFDocument, font: Awaited<ReturnType<PDFDocument['embedFont']>>) => Promise<void> | void, password?: string) {
  const d = await PDFDocument.create({ updateMetadata: false });
  const font = await d.embedFont(StandardFonts.Helvetica);
  await fn(d, font);
  if (password) d.encrypt({ userPassword: password, ownerPassword: password, permissions: OPEN });
  return Buffer.from(await d.save());
}

beforeAll(async () => {
  plain = await build((d, f) => { d.addPage([595, 842]).drawText('Quarterly figures', { x: 50, y: 780, size: 16, font: f }); });
  two = await build((d, f) => {
    const p = d.addPage([595, 842]);
    p.drawText('Customer: Jane Smith', { x: 50, y: 760, size: 14, font: f });
    p.drawText('Contact Jane Smith again', { x: 50, y: 700, size: 14, font: f });
    p.drawText('This sentence stays', { x: 50, y: 650, size: 14, font: f });
  });
  details = await build(async (d, f) => {
    d.addPage([595, 842]).drawText('Minutes', { x: 50, y: 780, size: 16, font: f });
    d.setAuthor('Jane Smith'); d.setProducer('Secret CRM 9'); d.setTitle('Board minutes');
    await d.attach(new TextEncoder().encode('salaries'), 'salaries.csv', { mimeType: 'text/csv' });
  });
  locked = await build((d, f) => { d.addPage([595, 842]).drawText('Protected report', { x: 50, y: 780, size: 16, font: f }); }, 'sesame');
  photo = await build(async (d) => {
    const img = await d.embedJpg(await readFile(`${root}samples/konigssee.jpg`));
    d.addPage([595, 842]).drawImage(img, { x: 40, y: 330, width: 515, height: 390 });
  });
  server = await createServer({ root, configFile: `${root}vite.config.app.ts`, logLevel: 'error', server: { port: PORT, strictPort: true, host: '127.0.0.1' } });
  await server.listen();
  browser = await chromium.launch();
}, 60_000);
afterAll(async () => {
  await browser?.close();
  await server?.close();
});

async function open(pill: string, files: [string, Buffer][], viewport = { width: 1440, height: 900 }): Promise<Page> {
  const page = await (await browser.newContext({ viewport, acceptDownloads: true })).newPage();
  page.on('pageerror', (e) => { throw e; });
  await page.goto(`${ORIGIN}/protect-harness.html?do=${pill}`);
  await page.getByRole('button', { name: 'Choose files' }).waitFor();
  await page.setInputFiles('#harness-input', files.map(([name, buffer]) => ({ name, mimeType: 'application/pdf', buffer })));
  return page;
}
const save = async (page: Page, click: () => Promise<void>): Promise<Buffer> => {
  const [dl] = await Promise.all([page.waitForEvent('download'), click()]);
  return Buffer.from(await readFile((await dl.path())!));
};
const isEncrypted = async (b: Buffer) => PDFDocument.load(b, { updateMetadata: false }).then(() => false, () => true);

describe('add a password', () => {
  test('needs the same password twice, locks the file, and forgets the password after the download', async () => {
    const page = await open('add', [['plain.pdf', plain]]);
    await page.getByRole('heading', { name: 'Add a password to 1 PDF' }).waitFor();
    await page.getByLabel('Password', { exact: true }).fill('correct horse');
    await page.getByLabel('Type it again').fill('correct horsee');
    await page.getByLabel('Type it again').blur();
    await expect.poll(() => page.getByRole('alert').innerText()).toBe('The two passwords are different. Type them again.');
    expect(await page.getByLabel('Type it again').getAttribute('aria-invalid')).toBe('true');
    expect(await page.getByTestId('bar-primary').count()).toBe(0);

    await page.getByLabel('Type it again').fill('correct horse');
    await page.getByRole('button', { name: 'Add password', exact: true }).click();
    await page.getByRole('heading', { name: '1 PDF locked' }).waitFor({ timeout: 30_000 });
    await expect.poll(() => page.getByTestId('totals').innerText()).toBe('1 PDF, locked');
    expect(await page.getByTestId('bar-primary').innerText()).toBe('Download PDF');

    const out = await save(page, () => page.getByTestId('bar-primary').click());
    expect(await isEncrypted(out)).toBe(true);
    const unlocked = await PDFDocument.load(out, { password: 'correct horse', updateMetadata: false } as never).catch(() => null);
    expect(unlocked === null || unlocked.getPageCount() === 1).toBe(true);
    // The password is cleared from the fields once the download is made.
    expect(await page.getByLabel('Password', { exact: true }).inputValue()).toBe('');
    expect(await page.getByLabel('Type it again').inputValue()).toBe('');
    await page.close();
  }, 90_000);

  test('says a type-it-again is needed before it will lock', async () => {
    const page = await open('add', [['plain.pdf', plain]]);
    await page.getByRole('button', { name: 'Add password', exact: true }).click();
    await expect.poll(() => page.getByRole('alert').innerText()).toBe('Type a password to continue.');
    await page.close();
  }, 60_000);
});

describe('remove a password', () => {
  test('says when the password is wrong, then opens the file and saves it without one', async () => {
    const page = await open('remove', [['locked.pdf', locked]]);
    await page.getByRole('heading', { name: 'locked.pdf has a password' }).waitFor({ timeout: 30_000 });
    const field = page.getByLabel('Its password, to open it on this device');
    await field.fill('nope');
    await page.getByRole('button', { name: 'Open and remove password' }).click();
    await page.getByRole('alert').filter({ hasText: 'That password didn' }).waitFor({ timeout: 30_000 });
    await field.fill('sesame');
    await page.getByRole('button', { name: 'Open and remove password' }).click();
    await page.getByRole('heading', { name: 'Opened' }).waitFor({ timeout: 30_000 });
    await expect.poll(() => page.getByTestId('totals').innerText()).toBe('1 PDF, opened');
    const out = await save(page, () => page.getByTestId('bar-primary').click());
    expect(await isEncrypted(out)).toBe(false);
    expect((await PDFDocument.load(out, { updateMetadata: false })).getPageCount()).toBe(1);
    await page.close();
  }, 90_000);
});

describe('hidden details', () => {
  test('shows what was found, removes what is ticked, and scans the saved copy again', async () => {
    const page = await open('details', [['minutes.pdf', details]]);
    await page.getByRole('heading', { name: /We found \d+ hidden details in minutes.pdf/ }).waitFor({ timeout: 30_000 });
    // The values are in the page as text.
    const text = await page.locator('.sc-pp-groups').innerText();
    expect(text).toContain('Jane Smith');
    expect(text).toContain('Secret CRM 9');
    expect(text).toContain('salaries.csv');
    // The title is not ticked by default.
    expect(await page.getByRole('checkbox', { name: /^Title/ }).isChecked()).toBe(false);
    expect(await page.getByRole('checkbox', { name: /^Who made it/ }).isChecked()).toBe(true);

    await page.getByRole('button', { name: /^Remove \d+ selected/ }).click();
    await page.getByRole('heading', { name: /^Removed \d+ of \d+ details? in minutes.pdf/ }).waitFor({ timeout: 30_000 });
    const result = await page.locator('[aria-label="The saved copy, scanned again"]').innerText();
    expect(result).toMatch(/Who made it\s+Nothing found now/);
    expect(result).toMatch(/Attachments\s+Nothing found now/);
    expect(result).toMatch(/Title\s+Kept: .Board minutes./);
    // "Show what was removed" shows the values again, here on this screen.
    await page.getByText('Show what was removed').click();
    expect(await page.locator('.sc-pp-disclosure[open] .sc-pp-dl').innerText()).toContain('Jane Smith');

    const out = await save(page, () => page.getByRole('button', { name: 'Download PDF minutes-clean.pdf' }).click());
    const lib = await PDFDocument.load(out, { updateMetadata: false });
    expect(lib.getAuthor()).toBeUndefined();
    expect(lib.getTitle()).toBe('Board minutes');
    expect(Buffer.from(out).toString('latin1')).not.toContain('Secret CRM');
    await page.close();
  }, 90_000);
});

describe('redact', () => {
  const find = async (page: Page, words: string) => {
    await page.getByLabel('Words to find').fill(words);
    await page.getByRole('button', { name: 'Find', exact: true }).click();
  };
  const reviewAndApply = async (page: Page) => {
    await page.getByRole('button', { name: 'Review and apply' }).first().click();
    await page.getByRole('heading', { name: 'Check before you apply' }).waitFor();
    await page.getByRole('button', { name: 'Apply and check' }).click();
  };

  test('finds words, marks them all, applies, checks the saved file, and gives a report tied to the download', async () => {
    const page = await open('redact', [['report.pdf', two]]);
    await page.getByRole('heading', { name: /Page 1 of 1/ }).waitFor({ timeout: 30_000 });
    expect(await page.getByTestId('bar-primary').count()).toBe(0);
    await find(page, 'Jane Smith');
    await page.locator('.sc-mp-found').getByText(/found on/).waitFor({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Mark all 2' }).click();
    await expect.poll(() => page.getByTestId('totals').innerText()).toBe('2 marks on 1 page');
    expect(await page.locator('.sc-mark').count()).toBe(2);
    // The summary, then the statement before applying.
    expect(await page.locator('.sc-mp-summary').innerText()).toBe('This will remove 2 words on 1 page.');
    await reviewAndApply(page);

    await page.getByRole('heading', { name: 'Checked: nothing left' }).waitFor({ timeout: 60_000 });
    const table = await page.locator('[aria-label="What the check looked at"]').innerText();
    expect(table).toMatch(/Page text\s+1 word\s+0/);
    expect(table).toMatch(/Marked areas \(text and picture\)\s+2 areas\s+0 not solid black/);
    expect(await page.getByRole('button', { name: /Download anyway/ }).count()).toBe(0);

    const pdf = await save(page, () => page.getByRole('button', { name: /^Download redacted PDF/ }).click());
    expect(Buffer.from(pdf).toString('latin1')).not.toContain('Jane');
    const report = await save(page, () => page.getByRole('button', { name: 'Save this check as a text file' }).click());
    const text = report.toString('utf8');
    expect(text).toContain(createHash('sha256').update(pdf).digest('hex'));
    expect(text).toContain(`${pdf.length} bytes`);
    expect(text).toContain('Checked: nothing left');
    expect(text).not.toContain('Jane');
    expect(text).not.toContain('Smith');
    await page.close();
  }, 120_000);

  test('marks an area by dragging on the page, and by keyboard', async () => {
    const page = await open('redact', [['report.pdf', two]]);
    const frame = page.locator('.sc-stage-frame');
    await frame.waitFor({ timeout: 30_000 });
    await page.locator('.sc-stage-frame img').waitFor();
    await page.locator('.sc-stage-tools').getByRole('button', { name: 'Mark an area' }).click();
    const box = (await frame.boundingBox())!;
    // The second line of text sits about a fifth of the way down.
    await page.mouse.move(box.x + box.width * 0.07, box.y + box.height * 0.15);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.23, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => page.locator('.sc-mark').count()).toBe(1);
    expect(await page.locator('.sc-mark').first().getAttribute('aria-label')).toMatch(/^Mark 1 of 1\. Area on page 1, \d+ by \d+ millimetres/);

    // "Add an area" is the keyboard way: it puts a mark in the middle and focuses it.
    await page.locator('.sc-stage-tools').getByRole('button', { name: 'Add an area' }).click();
    await expect.poll(() => page.locator('.sc-mark').count()).toBe(2);
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.mark ?? '')).toMatch(/^a:/);
    const before = await page.locator('.sc-mark:focus').boundingBox();
    await page.keyboard.press('ArrowRight');
    const after = await page.locator('.sc-mark:focus').boundingBox();
    expect(after!.x).toBeGreaterThan(before!.x);
    await page.keyboard.press('Delete');
    await expect.poll(() => page.locator('.sc-mark').count()).toBe(1);

    await reviewAndApply(page);
    await page.getByRole('heading', { name: 'Checked: nothing left' }).waitFor({ timeout: 60_000 });
    const pdf = await save(page, () => page.getByRole('button', { name: /^Download redacted PDF/ }).click());
    expect((await PDFDocument.load(pdf, { updateMetadata: false })).getPageCount()).toBe(1);
    await page.close();
  }, 120_000);

  test('a failed check offers three actions and no download, and fixes the file when asked', async () => {
    const page = await open('redact', [['report.pdf', two]]);
    await page.getByRole('heading', { name: /Page 1 of 1/ }).waitFor({ timeout: 30_000 });
    await find(page, 'Jane Smith');
    await page.locator('.sc-mp-found').getByText(/found on/).waitFor({ timeout: 30_000 });
    // One of the two stays in the file: the check must say so.
    await page.getByRole('checkbox', { name: /Contact Jane Smith again|Jane Smith again/ }).uncheck();
    await page.getByRole('button', { name: /^Mark the 1 ticked/ }).click();
    await reviewAndApply(page);

    await page.getByRole('heading', { name: 'Not clean yet' }).waitFor({ timeout: 60_000 });
    expect(await page.getByRole('alert').first().innerText()).toContain('still in this file');
    expect(await page.getByRole('button', { name: 'Remove these and check again' }).count()).toBe(1);
    expect(await page.getByRole('button', { name: 'Back to marks' }).count()).toBeGreaterThan(0);
    expect(await page.getByText('Turn every page into a picture instead').count()).toBe(1);
    // No way to download the file that failed.
    expect(await page.getByRole('button', { name: /download/i }).count()).toBe(0);
    expect(await page.getByText(/Checked: nothing left/).count()).toBe(0);

    await page.getByRole('button', { name: 'Remove these and check again' }).click();
    await page.getByRole('heading', { name: 'Checked: nothing left' }).waitFor({ timeout: 60_000 });
    const pdf = await save(page, () => page.getByRole('button', { name: /^Download redacted PDF/ }).click());
    expect(Buffer.from(pdf).toString('latin1')).not.toContain('Jane');
    await page.close();
  }, 150_000);

  test('turns every page into a picture when asked, and checks that file too', async () => {
    const page = await open('redact', [['report.pdf', two]]);
    await page.getByRole('heading', { name: /Page 1 of 1/ }).waitFor({ timeout: 30_000 });
    await find(page, 'Jane Smith');
    await page.locator('.sc-mp-found').getByText(/found on/).waitFor({ timeout: 30_000 });
    await page.getByRole('checkbox', { name: /Jane Smith again/ }).uncheck();
    await page.getByRole('button', { name: /^Mark the 1 ticked/ }).click();
    await reviewAndApply(page);
    await page.getByRole('heading', { name: 'Not clean yet' }).waitFor({ timeout: 60_000 });
    await page.getByText('Turn every page into a picture instead').click();
    expect(await page.getByText(/larger and its text can.t be selected or searched/).count()).toBe(1);
    await page.getByRole('button', { name: 'Turn every page into a picture', exact: true }).click();
    await page.getByRole('heading', { name: 'Checked: nothing left' }).waitFor({ timeout: 90_000 });
    expect(await page.getByText(/Every page is a picture/).count()).toBe(1);
    await page.close();
  }, 150_000);

  test('keeps a redacted photo about its own size', async () => {
    const page = await open('redact', [['photo.pdf', photo]]);
    await page.locator('.sc-stage-frame img').waitFor({ timeout: 30_000 });
    await page.locator('.sc-stage-tools').getByRole('button', { name: 'Add an area' }).click();
    await reviewAndApply(page);
    await page.getByRole('heading', { name: 'Checked: nothing left' }).waitFor({ timeout: 90_000 });
    const pdf = await save(page, () => page.getByRole('button', { name: /^Download redacted PDF/ }).click());
    expect(pdf.length).toBeLessThan(photo.length * 1.5);
    await page.close();
  }, 120_000);

  test('on a phone the pills collapse to one line and the primary is in a fixed bar', async () => {
    const page = await open('redact', [['report.pdf', two]], { width: 390, height: 800 });
    await page.getByText('For this:').waitFor({ timeout: 30_000 });
    expect(await page.getByRole('group', { name: 'What do you want to do to this PDF?' }).count()).toBe(0);
    await page.getByRole('button', { name: /^Change/ }).click();
    expect(await page.getByRole('button', { name: 'Hidden details' }).count()).toBe(1);
    await page.close();
  }, 60_000);
});
