// pnpm qa:a11y <base url> [path ...]
// Runs axe (WCAG 2.2 AA and best practices) on the given pages (default: the
// key pages) at desktop and phone widths.
import { createRequire } from 'node:module'
import fs from 'node:fs'
import { baseUrl, launch } from './browser.mjs'

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')
const paths = process.argv.slice(3).length
  ? process.argv.slice(3)
  : ['/', '/about', '/contact', '/careers', '/posts']
const browser = await launch()
let problems = 0
for (const [label, width] of [
  ['desktop', 1440],
  ['phone', 390],
]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  for (const path of paths) {
    await page.goto(baseUrl + path, { waitUntil: 'networkidle' })
    await page.addScriptTag({ content: axe })
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
        })
      ).violations.map(
        (v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`,
      ),
    )
    problems += violations.length
    console.log(
      `${label.padEnd(8)} ${path.padEnd(30)} ${violations.length ? '\n   ' + violations.join('\n   ') : 'ok'}`,
    )
  }
  await page.close()
}
await browser.close()
process.exit(problems ? 1 : 0)
