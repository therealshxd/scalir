// Renders the comps to PNG at 375, 768 and 1440 px wide (full page).
// Run from apps/image-optimiser so `playwright` resolves:
//   cd apps/image-optimiser && node ../../design/comps/render.mjs
// Pass page names to render only those, e.g. `node ../../design/comps/render.mjs site-home site-landing`.
// Set CHROMIUM_PATH if the Playwright-pinned browser build is not installed.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(DIR, 'png');
const ALL = ['embed-idle', 'embed-results', 'full-app', 'site-home', 'site-landing', 'site-text', 'site-sections', 'site-motion'];
const PAGES = process.argv.length > 2 ? process.argv.slice(2) : ALL;
const WIDTHS = [375, 768, 1440];
mkdirSync(OUT, { recursive: true });
// Resolve playwright from the working directory (apps/image-optimiser), not from this file.
const { chromium } = createRequire(resolve(process.cwd(), 'package.json'))('playwright');

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
try {
  for (const width of WIDTHS) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
    for (const name of PAGES) {
      await page.goto(pathToFileURL(resolve(DIR, `${name}.html`)).href, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      const file = resolve(OUT, `${name}-${width}.png`);
      await page.screenshot({ path: file, fullPage: true });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      console.log(`${file}${overflow > 0 ? `  (horizontal overflow ${overflow}px)` : ''}`);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
