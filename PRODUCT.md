# Product

<!-- impeccable:product-schema 1 -->

Written 2026-12-09 by impeccable `init`, run unattended inside a build task (no way to reach Shad).
Facts come from the repository, `docs/superpowers/specs/2026-12-09-scalir-on-payload-design.md`
and the task brief; anything inferred rather than stated is listed under "Assumptions to confirm".

## Platform

web

## Users

- **The search visitor (most traffic).** Arrives on scalir.org or one of its keyword landing pages
  (HEIC to JPG, compress for web, resize, and so on) from a search, with images in hand and one
  job to do: make them smaller, resize them, or convert them. Not a designer; often on a phone or a
  work laptop; wants the files back in under a minute and does not want to sign up or upload.
- **The returning batch user.** Small-business owners, bloggers, shop owners and web developers who
  optimise folders of photos regularly (product shots, blog images, email attachments). They use
  the full app at app.scalir.org, the installed PWA, the Windows and Linux desktop app, or the
  self-hosted Docker image, and care about presets, naming and per-image quality.
- **The self-hoster.** Runs the tool-only Docker image for a team; sees the same full-mode UI.

## Product Purpose

Scalir is a free, open-source (MIT), private image optimiser that runs entirely in the browser:
it resizes, compresses and converts whole batches of images on the visitor's own device. Success
is files out, smaller, in under a minute, with nothing uploaded.

## Positioning

The image bytes never leave the device. Every codec (MozJPEG, libwebp, libpng, AVIF, libheif) runs
as WebAssembly in the visitor's tab, in parallel workers, so it works offline and there is no
server, account, limit or queue. Nothing is uploaded, and the tool says so where files go in ("Nothing is uploaded. Your images stay on this device.").

## Operating Context

- **Embed:** the tool is the hero at the top of every scalir.org landing page (Payload 3 site,
  Plan 2), placed by an App section with that page's starting goal and format. The page around it
  persuades; the tool itself is a working instrument.
- **Full app:** app.scalir.org, three panes (queue, before/after, settings), the same static build
  as the desktop app and the Docker image. `noindex`, canonical to scalir.org. Installs as a PWA
  and works offline.
- Files arrive by drop (anywhere on the page), file picker, folder picker (Chromium), or the
  "Launch full app" handover from a landing page (tab to tab with `postMessage`, still no upload).
- Output leaves as single downloads, a ZIP, or straight to a folder (Chromium).

## Site goals (Plan 2)

Added 2026-12-10 by impeccable `shape` for the site's Persuade surfaces, run unattended inside
Plan 2 Task 2 (no way to reach Shad). Shad's brief, 2026-12-09: "rebuild the site with a more
web-app type landing page on each page so we can actually showcase the product higher up, think
about animations and interactions that could help this".

- **Job of every page:** the search visitor does the job on the page they landed on. On Home and
  every convert and compress page the tool follows the intro directly and is usable in the first
  viewport on desktop and within one scroll on a phone; the page's own copy explains and reassures
  below it.
- **What the visitor should believe:** it works (they can see it work, on their own files or the
  samples, in seconds), it is private (the promise shown where files go in), it is free
  and has no catch (no account, open source, self-hostable).
- **Proof on hand:** the tool itself and its real output on the four sample photos (for example
  lake-autumn.jpg 1.77 MB to 418 KB with Smallest; the four together 3.66 MB to 0.85 MB, 77%
  smaller). Nothing else: no user counts, ratings or logos.
- **Search:** each page keeps today's URL, title, description, h1 and copy (Plan 2 global
  constraints), and Lighthouse 100 on mobile and desktop, so nothing above the fold may cost a
  render-blocking font, a large image or a load animation.
- **Success:** files dropped from the landing page (the tool's `images-added` event) per visit,
  downloads, and hand-overs to the full app; not time on page.

## Capabilities and Constraints

- Input: JPG, PNG, WebP, AVIF, HEIC/HEIF, GIF, TIFF, BMP. Output: Auto, JPG, PNG, WebP, AVIF.
- Goals (exact values live in the plan's Global Constraints): Website, Email, Social, Smallest,
  Best quality. Quality levels Good / Better / Best = floors 60 / 70 / 80.
- Fine-tune: longest side in px, max MB per file, quality floor, file name prefix. Full app adds
  resize by width, height or percent, suffix, new name, lower case, web-safe names, numbering,
  "Switch to WebP when it is clearly smaller", custom presets, per-image quality.
- Dropping files starts the batch; there is no Optimise button. Changing goal or format re-runs it.
- The engine (`apps/image-optimiser/src/core/`) is fixed; only the UI changes.
- Performance: today's site scores 100 on all four Lighthouse categories, mobile and desktop; the
  tool must be usable from server-rendered HTML before its bundle has loaded.
- Copy: British English, sentence case, no em dashes, the visitor's own words.
- Donate links to `https://www.paypal.com/ncp/payment/5ZZUTJ98X9E78` (new tab).

## Brand Commitments

- Name: Scalir. Domain scalir.org, app at app.scalir.org.
- Scalir keeps its name and its mark (`apps/image-optimiser/public/pwa-192.png`: an image frame with
  inward arrows on a rounded tile), recoloured from cyan to Iris with the shape unchanged. The tool
  is dark and wears the Shad Digital brand v2.4 palette (Ink, Night, Royal, Violet, Iris, Paper) and
  Manrope and Inter, so Scalir and shad.digital read as one family. The full app carries a quiet
  "by Shad Digital" link; the embed does not.
- Voice: plain, calm, factual, a little warm. Says what happens in numbers ("1.9 MB to 240 KB").
  No hype, no exclamation marks, no "AI".

## Evidence on Hand

- Four licensed sample photos (Pexels), `apps/image-optimiser/public/samples/`:
  `lake-autumn.jpg` (3600x2400, 1.85 MB), `konigssee.jpg` (3000x1462, 759 KB),
  `product-cutout.png` (700x760, transparent, 299 KB), `portrait.heic` (1400x2100, HEIC, 925 KB).
  Licences in `apps/image-optimiser/samples/LICENCES.md`.
- Real results come from running the engine on those photos; no other benchmark exists.
- Not on hand, never to be invented: user counts, testimonials, ratings, press, "trusted by" logos.

## Product Principles

1. **The tool is the page.** A visitor can do the job from the first viewport; everything else
   explains or reassures.
2. **Show the result in numbers.** Before and after sizes, percentage saved, real dimensions.
3. **Core first, the rest folded.** Goal and format up front; Fine-tune and the full app hold the
   rest (progressive disclosure).
4. **Private and provable.** Nothing in the UI implies an upload; the privacy claim is shown where
   the work happens.
5. **Fast and accessible by construction.** Tokens, labelled controls and reduced-motion support
   are built in, not checked afterwards.

## Accessibility & Inclusion

WCAG 2.2 AA (Shad Digital Wave 4 rules): text contrast 4.5:1 (3:1 for large text and control
boundaries); targets at least 24x24 px, 44x44 for the main touch controls; visible focus that
sticky bars never cover; a label on every input; an accessible name on every icon-only control;
body text at least 16 px, line height about 1.5, prose 50 to 75 characters a line; every
animation off under `prefers-reduced-motion: reduce`, driven from duration tokens.

## Decisions

Approved by Shad on 2026-12-09:

- **The direction and the comps.** The design direction (DESIGN.md and the surface briefs in
  `.impeccable/surfaces/`) and the comps
  `design/comps/png/{embed-idle,embed-results,full-app}-{375,768,1440}.png`: the dark ground, the
  shipped mark (`pwa-192.png`, the gradient only inside it) and the statement ledger.
- **The face.** Superseded 2026-12-21 by the brand: Manrope for headings and the total, Inter for
  words, controls and figures (it was Atkinson Hyperlegible Next, chosen 2026-12-09).
- **Never bigger without being asked.** When a goal picked the format, a web-friendly original
  (JPG, PNG, WebP, AVIF) that would get bigger is kept as it is ("Already small, kept as is"). When
  the visitor picked the format, the image is converted and shown as "N% larger".

## Assumptions to confirm

These were inferred because Shad could not be asked during the task. Each is a question for him.

1. **Who the users are.** The audience above (search visitors first, repeat batch users second,
   self-hosters third) is inferred from the spec and the 15 keyword pages, not from analytics.
2. **A light theme later.** The tool is dark. A light set exists for the site's pages (`semantic-light`
   in `design/tokens.json`); no light theme of the tool itself is designed, and the full app could want
   one later for print and product photographers.
3. **Voice.** "Plain, calm, factual, a little warm" is inferred from existing copy.
4. **Desktop app chrome.** The desktop updater banner is assumed to sit above the full app's top
   bar, as today; it is not redesigned here.
5. **Site structure (Plan 2 Task 2).** The site direction was set without Shad: the page reads as
   a statement (h2 in a left label column, content right, hairline entries), the tool directly
   under the intro, and one authored motion (the drop bar that brings an off-screen drop back to
   the tool). The two other structures the roll dealt are in the Task 2 report.
6. **Home shows the sample run.** The Home comp shows the tool one tap after "Try with sample
   photos"; on first load it is idle, as on the landing comp. The samples are fetched only on that
   tap (3.8 MB), never on load.
7. **Display face.** Answered by the brand: Manrope. The tool's embed now carries about 72 KB of
   fonts (it was 34 KB); confirm that is acceptable against the Lighthouse 100 budget.
8. **Old illustrations dropped.** The gradient illustrations in `apps/image-optimiser/public/img/`
   are not carried to the new site. Home's proof image becomes a real before and after of
   lake-autumn.jpg; text pages may show a real screenshot of the shipped app (the self-hosting comp
   uses the full-app comp in its place).
9. **Hero calls to action go.** Home's "Compress images now" and "See features" buttons and the
   landing pages' "Try it now" button scrolled to the tool; with the tool directly under the intro
   the hero buttons are dropped (the FAQ's buttons stay). Home's h2 over the tool, "Compress &
   resize your images", and its stale sub line are dropped too.
10. **PDF compressor in the header** links to the roadmap (where it is "Next") until it exists.
11. **The drop bar's words** ("Drop to start", "They start shrinking the moment they land.") are
   the tool's own; on the site they need a home in the admin (an App section field or a site
   global) to keep every visible word editable.
12. **Footer base row** keeps "Built by Shad · MIT licensed"; Privacy moves into its own Legal
   column, so it leaves the byline.
13. **Brand decisions taken without Shad (2026-12-21).** The tool's action fill is Violet (#7959ec,
   white text 4.7:1) rather than Royal, because Royal fails 3:1 as an edge on dark; Iris is the link
   and focus colour; Donate is a quiet link, not a bordered button; "by Shad Digital" sits beside
   the name in the full app. All are reversible in `design/tokens.json` and `TopBar.svelte`.
