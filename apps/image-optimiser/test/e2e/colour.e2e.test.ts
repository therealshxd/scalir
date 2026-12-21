// A photo with a wide-gamut (Display P3) profile keeps its colours: the outputs carry no profile, so
// the pixels must be converted to sRGB on the way through.
import { afterAll, beforeAll, expect, test } from 'vitest';
import { chromium, type Browser } from 'playwright';
import { readFile } from 'node:fs/promises';
import JSZip from 'jszip';
import { serve, type Served } from './serve';

let browser: Browser;
let app: Served;

beforeAll(async () => {
  app = await serve({ '/': 'dist-e2e/app' }, 4407);
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
  await app?.close();
});

test('a Display P3 JPEG keeps its colours', async () => {
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(`${app.origin}/?goal=web`);
  const input = Buffer.from(await page.evaluate(async () => {
    const c = new OffscreenCanvas(400, 300);
    const x = c.getContext('2d', { colorSpace: 'display-p3' })!;
    x.fillStyle = 'color(display-p3 0.8 0.3 0.2)';
    x.fillRect(0, 0, 400, 300);
    const b = await c.convertToBlob({ type: 'image/jpeg', quality: 1 });
    return Array.from(new Uint8Array(await b.arrayBuffer()));
  }));
  expect(input.includes('ICC_PROFILE')).toBe(true);
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p3.jpg', mimeType: 'image/jpeg', buffer: input });
  const button = page.getByRole('button', { name: /Download all/ }).first();
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const zip = await JSZip.loadAsync(await readFile((await download.path())!));
  const output = await Object.values(zip.files)[0].async('nodebuffer');
  const colour = (bytes: Buffer, type: string) => page.evaluate(async ([data, t]) => {
    const bmp = await createImageBitmap(new Blob([new Uint8Array(data as number[])], { type: t as string }));
    const x = new OffscreenCanvas(10, 10).getContext('2d')!;
    x.drawImage(bmp, 0, 0);
    return Array.from(x.getImageData(5, 5, 1, 1).data).slice(0, 3);
  }, [Array.from(bytes), type] as const);
  const before = await colour(input, 'image/jpeg');
  const after = await colour(output, 'image/webp');
  before.forEach((v, i) => expect(Math.abs(v - after[i])).toBeLessThanOrEqual(4));
  await context.close();
}, 40_000);
