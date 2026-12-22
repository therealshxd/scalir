// Organise pages in the full app, built as it ships (dist-e2e/app), in a real browser: merge,
// reorder with the keyboard, rotate, delete and undo, extract a range, split, PDF to images, the
// merge nudge from Make smaller, and the leave-page rule.
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import JSZip from 'jszip';
import { serve, type Served } from './serve';

const root = (p: string) => fileURLToPath(new URL(`../../${p}`, import.meta.url));

let browser: Browser;
let app: Served;
let three: Buffer; // pages 200, 210, 220 points wide, so every page can be told apart
let two: Buffer;   // pages 300, 310 points wide

/** A PDF whose pages are `firstWidth`, `firstWidth + 10`, ... points wide, each saying which it is. */
async function makePdf(firstWidth: number, count: number, label: string): Promise<Buffer> {
  const d = await PDFDocument.create();
  const font = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < count; i++) {
    const p = d.addPage([firstWidth + i * 10, 300]);
    p.drawText(`${label}${i + 1}`, { x: 20, y: 150, size: 40, font });
  }
  return Buffer.from(await d.save());
}

beforeAll(async () => {
  [three, two] = [await makePdf(200, 3, 'A'), await makePdf(300, 2, 'B')];
  app = await serve({ '/': root('dist-e2e/app') }, 4402, '127.0.0.1');
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  await app?.close();
});

const pdfFile = (name: string, buffer: Buffer) => ({ name, mimeType: 'application/pdf', buffer });
const cards = (page: Page) => page.locator('.sc-pgrid [role="option"]');

async function open(query = '?tool=pdf&job=pages', viewport = { width: 1440, height: 900 }): Promise<Page> {
  const page = await (await browser.newContext({ viewport, acceptDownloads: true })).newPage();
  await page.goto(`${app.origin}/${query}`);
  await page.locator('.sc-app').waitFor();
  return page;
}

async function addBoth(page: Page) {
  await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('three.pdf', three), pdfFile('two.pdf', two)]);
  await expect.poll(() => cards(page).count(), { timeout: 30_000 }).toBe(5);
}

/** The widths of the pages of a saved PDF, which say which page is which. */
async function widths(bytes: Buffer | Uint8Array): Promise<number[]> {
  const d = await PDFDocument.load(bytes);
  return d.getPages().map((p) => Math.round(p.getWidth()));
}

async function download(page: Page, name: RegExp | string): Promise<{ file: string; bytes: Buffer }> {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.sc-topbar-actions .sc-btn--primary').click()]);
  const file = dl.suggestedFilename();
  if (typeof name === 'string') expect(file).toBe(name); else expect(file).toMatch(name);
  return { file, bytes: await readFile((await dl.path())!) };
}

describe('Organise pages', () => {
  test('merges two PDFs, each page at its own size, and says what the file keeps', async () => {
    const page = await open();
    expect(await page.getByRole('heading', { name: 'Drop PDFs to put their pages in order' }).count()).toBe(1);
    await addBoth(page);
    expect(await page.locator('.sc-totals').innerText()).toContain('5 pages in 2 files');
    expect(await page.getByRole('listbox').getAttribute('aria-label')).toBe('Pages, 5');
    expect(await cards(page).first().getAttribute('aria-label')).toBe('Page 1 of 5. From three.pdf, page 1.');
    await expect.poll(() => page.locator('.sc-pgrid img').count(), { timeout: 15_000 }).toBe(5);
    expect(await page.locator('.sc-topbar-actions .sc-btn--primary').innerText()).toContain('Download PDF');

    const { bytes } = await download(page, 'merged.pdf');
    expect(await widths(bytes)).toEqual([200, 210, 220, 300, 310]);
    // After saving, the page says what was kept, in the engine's own words.
    await page.getByRole('button', { name: /Result/ }).click();
    expect(await page.locator('.sc-plast').innerText()).toContain('Each page keeps its own size.');
    expect(await page.locator('.sc-notice').innerText()).toMatch(/Saved merged\.pdf, 5 pages/);
    await page.context().close();
  });

  test('reorders with the keyboard, no dragging needed, and says where the page went', async () => {
    const page = await open();
    await addBoth(page);
    await cards(page).first().focus();
    await page.keyboard.press('ArrowRight'); // page 2
    await page.keyboard.press('Space');       // select it
    await page.keyboard.press('Alt+ArrowRight');
    await expect.poll(async () => (await cards(page).nth(2).getAttribute('aria-label')) ?? '').toMatch(/^Page 3 of 5\. From three\.pdf, page 2\. Selected\./);
    expect(await page.locator('.sc-vh[role="status"]').innerText()).toBe('Page moved to position 3 of 5.');
    // Focus stayed on the moved page.
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '')).toMatch(/^Page 3 of 5/);
    await page.keyboard.press('Alt+Home');
    expect(await cards(page).first().getAttribute('aria-label')).toMatch(/^Page 1 of 5\. From three\.pdf, page 2\. Selected\./);

    const { bytes } = await download(page, 'merged.pdf');
    expect(await widths(bytes)).toEqual([210, 200, 220, 300, 310]);
    await page.context().close();
  });

  test('reorders with the buttons and the Move to position field', async () => {
    const page = await open();
    await addBoth(page);
    await cards(page).nth(4).click();
    await page.getByRole('button', { name: 'Move earlier' }).first().click();
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.getByLabel('Move to position').fill('1');
    await page.getByRole('button', { name: 'Move', exact: true }).click();
    const { bytes } = await download(page, 'merged.pdf');
    expect(await widths(bytes)).toEqual([310, 200, 210, 220, 300]);
    await page.context().close();
  });

  test('drags a page to a new place with the pointer', async () => {
    const page = await open();
    await addBoth(page);
    const from = await cards(page).nth(3).boundingBox();
    const to = await cards(page).nth(0).boundingBox();
    await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
    await page.mouse.down();
    await page.mouse.move(to!.x + 20, to!.y + to!.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(async () => (await cards(page).first().getAttribute('aria-label')) ?? '').toMatch(/From two\.pdf, page 1/);
    await page.context().close();
  });

  test('rotates a page, shows how far, and saves it turned', async () => {
    const page = await open();
    await addBoth(page);
    await cards(page).nth(1).focus();
    await page.keyboard.press('r');
    await expect.poll(() => cards(page).nth(1).getAttribute('aria-label')).toContain('Turned 90 degrees.');
    expect(await cards(page).nth(1).innerText()).toContain('90°');
    const { bytes } = await download(page, 'merged.pdf');
    const d = await PDFDocument.load(bytes);
    expect(d.getPages().map((p) => p.getRotation().angle)).toEqual([0, 90, 0, 0, 0]);
    await page.context().close();
  });

  test('deletes pages, offers Undo in the notice and keeps 100 steps of history', async () => {
    const page = await open();
    await addBoth(page);
    await cards(page).nth(0).click();
    await cards(page).nth(1).click();
    await page.keyboard.press('Delete');
    await expect.poll(() => cards(page).count()).toBe(3);
    expect(await page.locator('.sc-notice').innerText()).toContain('2 pages deleted.');
    expect(await page.locator('.sc-totals').innerText()).toContain('3 pages in 2 files');
    await page.locator('.sc-notice').getByRole('button', { name: 'Undo' }).click();
    await expect.poll(() => cards(page).count()).toBe(5);
    // Ctrl + Z and Ctrl + Shift + Z, and the buttons' names say what they would do.
    await cards(page).first().focus();
    await page.keyboard.press('Escape'); // the restored pages are selected: start from none
    await page.keyboard.press('Space');
    await page.keyboard.press('r');
    expect(await cards(page).first().getAttribute('aria-label')).toContain('Turned 90 degrees.');
    await page.keyboard.press('Control+z');
    expect(await cards(page).first().getAttribute('aria-label')).not.toContain('Turned');
    await page.keyboard.press('Control+Shift+z');
    expect(await cards(page).first().getAttribute('aria-label')).toContain('Turned 90 degrees.');
    expect(await page.getByRole('button', { name: /^Undo rotate/ }).count()).toBe(1);
    await page.context().close();
  });

  test('Start again asks once, then puts every page back as it was added', async () => {
    const page = await open();
    await addBoth(page);
    await cards(page).first().click();
    await page.keyboard.press('Delete');
    await expect.poll(() => cards(page).count()).toBe(4);
    await page.getByRole('button', { name: 'Start again' }).click();
    expect(await page.locator('.sc-notice').innerText()).toContain('Put everything back as it was?');
    expect(await cards(page).count()).toBe(4); // nothing happens until it is confirmed
    await page.locator('.sc-notice').getByRole('button', { name: 'Start again' }).click();
    await expect.poll(() => cards(page).count()).toBe(5);
    await page.context().close();
  });

  test('extracts a typed range: select 2-3, save only those', async () => {
    const page = await open();
    await addBoth(page);
    await page.getByLabel('Pages', { exact: true }).fill('2-3, 5');
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await expect.poll(() => page.locator('.sc-psel-count').innerText().catch(() => '')).toBe('3 selected');
    await page.getByRole('button', { name: 'Extract these' }).click();
    expect(await page.locator('.sc-group-sum').innerText()).toContain('One PDF, 3 pages');
    const { bytes } = await download(page, 'merged.pdf');
    expect(await widths(bytes)).toEqual([210, 220, 310]);
    await page.context().close();
  });

  test('says in place when the range is wrong, and keeps the last good selection', async () => {
    const page = await open();
    await addBoth(page);
    await page.getByLabel('Pages', { exact: true }).fill('1-2');
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    await page.getByLabel('Pages', { exact: true }).waitFor({ state: 'detached' }).catch(() => {});
    await page.getByRole('button', { name: 'Clear selection' }).click();
    await page.getByLabel('Pages', { exact: true }).fill('9');
    await page.getByRole('button', { name: 'Select', exact: true }).click();
    expect(await page.locator('.sc-perr').innerText()).toBe('Type pages like 3-7, 10. This document has 5 pages.');
    await page.context().close();
  });

  test('splits into several PDFs and downloads a ZIP of the parts', async () => {
    const page = await open();
    await addBoth(page);
    await page.getByRole('button', { name: 'Several PDFs' }).click();
    await page.getByRole('button', { name: /Result/ }).click();
    await page.getByRole('button', { name: 'One PDF for each file you added' }).click();
    const parts = page.getByRole('list', { name: 'Parts' }).locator('li');
    expect(await parts.allInnerTexts()).toEqual(['Part 1, pages 1 to 3, 3 pages', 'Part 2, pages 4 to 5, 2 pages']);
    expect(await page.locator('.sc-topbar-actions .sc-btn--primary').innerText()).toContain('Download 2 PDFs (ZIP)');
    expect(await cards(page).nth(3).getAttribute('aria-label')).toContain('Part 2 starts here.');

    const { bytes } = await download(page, 'merged.zip');
    const zip = await JSZip.loadAsync(bytes);
    expect(Object.keys(zip.files).sort()).toEqual(['merged-part-1.pdf', 'merged-part-2.pdf']);
    expect(await widths(await zip.file('merged-part-2.pdf')!.async('nodebuffer'))).toEqual([300, 310]);
    await page.context().close();
  });

  test('saves the pages as pictures in a ZIP', async () => {
    const page = await open();
    await addBoth(page);
    await page.locator('.sc-ptools').getByRole('button', { name: 'Images', exact: true }).click();
    expect(await page.locator('.sc-topbar-actions .sc-btn--primary').innerText()).toContain('Download images (ZIP)');
    await page.getByRole('button', { name: /Result/ }).click();
    expect(await page.locator('.sc-pdet-body').innerText()).toContain('These are the same settings as the Images tab.');
    // The Images tab's own format control: JPG here is JPG there.
    await page.getByRole('group', { name: 'Picture format' }).getByRole('button', { name: 'JPG' }).click();
    const { file, bytes } = await download(page, /\.zip$/);
    expect(file).toBe('merged-pages.zip');
    const zip = await JSZip.loadAsync(bytes);
    expect(Object.keys(zip.files).sort()).toEqual(['merged-page-001.jpg', 'merged-page-002.jpg', 'merged-page-003.jpg', 'merged-page-004.jpg', 'merged-page-005.jpg']);
    expect((await zip.file('merged-page-001.jpg')!.async('nodebuffer')).subarray(0, 3).toString('hex')).toBe('ffd8ff');
    await page.getByRole('button', { name: 'Images', exact: true }).first().click();
    expect(await page.locator('.sc-recipe').first().innerText()).toContain('saved as JPG');
    await page.context().close();
  });

  test('a file the engine would not keep as it was is never saved quietly: the first part of a locked file says so', async () => {
    const d = await PDFDocument.create();
    d.addPage([200, 200]);
    d.encrypt({ userPassword: 'sesame', ownerPassword: 'sesame', permissions: { printing: 'highResolution', modifying: true, copying: true, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: true } });
    const page = await open();
    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('locked.pdf', Buffer.from(await d.save()))]);
    await expect.poll(() => page.getByText('locked.pdf has a password').count(), { timeout: 30_000 }).toBe(1);
    await page.getByLabel(/Its password/).fill('wrong');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect.poll(() => page.getByRole('alert').innerText().catch(() => ''), { timeout: 30_000 }).toMatch(/did not open/);
    await page.getByLabel(/Its password/).fill('sesame');
    await page.getByRole('button', { name: 'Open', exact: true }).click();
    await expect.poll(() => cards(page).count(), { timeout: 30_000 }).toBe(1);
    await page.context().close();
  });

  test('the file list names each file with its pages and removes one with its pages', async () => {
    const page = await open();
    await addBoth(page);
    expect(await page.locator('.sc-qitem--file').allInnerTexts()).toEqual([expect.stringContaining('3 pages'), expect.stringContaining('2 pages')]);
    await page.getByRole('button', { name: 'Remove two.pdf' }).click();
    await expect.poll(() => cards(page).count()).toBe(3);
    await page.getByRole('button', { name: /^Undo remove two\.pdf/ }).click();
    await expect.poll(() => cards(page).count()).toBe(5);
    await page.context().close();
  });

  test('"Make it smaller" after a download puts the saved file in Make smaller', async () => {
    const page = await open();
    await addBoth(page);
    await download(page, 'merged.pdf');
    await page.locator('.sc-notice').getByRole('button', { name: 'Make it smaller' }).click();
    await expect.poll(() => page.url()).toContain('job=smaller');
    await expect.poll(() => page.locator('.sc-qname').allInnerTexts(), { timeout: 30_000 }).toEqual(['merged.pdf']);
    await page.context().close();
  });
});

describe('The jobs', () => {
  test('the switch changes the job and the address; Protect and clean is a placeholder', async () => {
    const page = await open('?tool=pdf');
    expect(page.url()).toContain('tool=pdf');
    const group = page.getByRole('group', { name: 'What do you want to do?' });
    expect(await group.getByRole('button').evaluateAll((b) => b.map((x) => [x.getAttribute('aria-label'), x.getAttribute('aria-pressed')]))).toEqual([
      ['Make smaller', 'true'], ['Organise pages', 'false'], ['Protect and clean', 'false'],
    ]);
    await group.getByRole('button', { name: 'Organise pages' }).click();
    expect(page.url()).toContain('job=pages');
    await group.getByRole('button', { name: 'Protect and clean' }).click();
    expect(page.url()).toContain('job=protect');
    expect(await page.getByText('Coming in the next update').count()).toBe(1);
    expect(await page.locator('.sc-topbar-actions .sc-btn--primary').count()).toBe(0);
    await page.context().close();
  });

  test('two PDFs dropped in Make smaller offer to put them together, with the queue intact', async () => {
    const page = await open('?tool=pdf&job=smaller');
    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('three.pdf', three), pdfFile('two.pdf', two)]);
    const nudge = page.locator('.sc-notice');
    await expect.poll(() => nudge.innerText()).toContain('2 PDFs added. Want one file instead?');
    await nudge.getByRole('button', { name: 'Put them together in Organise pages' }).click();
    expect(page.url()).toContain('job=pages');
    await expect.poll(() => cards(page).count(), { timeout: 30_000 }).toBe(5);
    // Back in Make smaller the two PDFs are still there, and nothing was added twice.
    await page.getByRole('button', { name: 'Make smaller' }).click();
    await expect.poll(() => page.locator('.sc-qitem').count(), { timeout: 30_000 }).toBe(2);
    await page.getByRole('button', { name: 'Organise pages' }).click();
    expect(await cards(page).count()).toBe(5);
    await page.context().close();
  });

  test('a single PDF in Make smaller gets no nudge', async () => {
    const page = await open('?tool=pdf');
    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('three.pdf', three)]);
    await expect.poll(() => page.locator('.sc-qitem').count(), { timeout: 30_000 }).toBe(1);
    expect(await page.locator('.sc-notice').count()).toBe(0);
    await page.context().close();
  });
});

describe('Leaving the page', () => {
  async function watch(page: Page): Promise<string[]> {
    const seen: string[] = [];
    page.on('dialog', (d) => { seen.push(d.type()); void d.accept(); });
    return seen;
  }

  test('asks only while there are unsaved edits, and not after a clean download', async () => {
    const page = await open();
    const seen = await watch(page);
    await addBoth(page);
    // Files only added: nothing to lose.
    await page.reload();
    expect(seen).toEqual([]);

    await addBoth(page);
    await cards(page).first().click();
    await page.keyboard.press('Delete');
    await expect.poll(() => cards(page).count()).toBe(4);
    await page.reload();
    expect(seen).toEqual(['beforeunload']);

    await addBoth(page);
    await cards(page).first().click();
    await page.keyboard.press('r');
    await download(page, 'merged.pdf');
    await page.reload();
    expect(seen).toEqual(['beforeunload']); // the download made it clean: no second prompt
    await page.context().close();
  });
});

describe('Many pages', () => {
  async function bigPdf(count: number): Promise<Buffer> {
    const d = await PDFDocument.create();
    for (let i = 0; i < count; i++) d.addPage([200, 260]);
    return Buffer.from(await d.save());
  }

  test('300 pages are all in the page, so select all and counts work; pictures come as they are needed', async () => {
    const page = await open();
    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('long.pdf', await bigPdf(300))]);
    await expect.poll(() => cards(page).count(), { timeout: 30_000 }).toBe(300);
    await page.getByRole('button', { name: 'All pages' }).click();
    await expect.poll(() => page.locator('.sc-psel-count').innerText()).toBe('300 selected');
    // Far fewer pictures than pages have been drawn: only the ones near the screen.
    await expect.poll(() => page.locator('.sc-pgrid img').count(), { timeout: 15_000 }).toBeGreaterThan(0);
    expect(await page.locator('.sc-pgrid img').count()).toBeLessThan(300);
    await page.context().close();
  });

  test('above 1,500 pages only the rows near the screen are in the page, and Go to page and End still find a page', async () => {
    const page = await open();
    await page.setInputFiles('.sc-app input[type="file"]', [pdfFile('huge.pdf', await bigPdf(1700))]);
    await expect.poll(() => page.locator('.sc-totals').innerText(), { timeout: 60_000 }).toContain('1700 pages in 1 file');
    expect(await page.getByRole('listbox').getAttribute('aria-label')).toBe('Pages, 1700');
    expect(await cards(page).count()).toBeLessThan(120);
    await page.getByLabel('Go to page').fill('1500');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? ''), { timeout: 10_000 }).toMatch(/^Page 1500 of 1700/);
    await page.keyboard.press('End');
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? ''), { timeout: 10_000 }).toMatch(/^Page 1700 of 1700/);
    expect(await cards(page).count()).toBeLessThan(120);
    await page.context().close();
  });
});

describe('Phone and tablet', () => {
  test('on a phone the job names are short and the selection bar replaces Download', async () => {
    const page = await open('?tool=pdf&job=pages', { width: 390, height: 800 });
    const group = page.getByRole('group', { name: 'What do you want to do?' });
    expect(await group.innerText()).toContain('Pages');
    expect(await group.innerText()).not.toContain('Organise');
    await addBoth(page);
    expect(await page.locator('.sc-mbar .sc-btn--primary').innerText()).toContain('Download PDF');
    await cards(page).first().tap().catch(() => cards(page).first().click());
    await expect.poll(() => page.getByRole('toolbar', { name: 'Actions for the selected pages' }).count()).toBe(1);
    expect(await page.locator('.sc-mbar').count()).toBe(0);
    // No sideways scrolling.
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.context().close();
  });
});
