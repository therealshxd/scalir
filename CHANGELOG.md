# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **Organise pages**, in the full app and the desktop app: a new job beside Make smaller, chosen with
  the switch at the start of the purpose band (the address is `?tool=pdf&job=pages`). Drop one or more
  PDFs and their pages appear as one document. Join several files into one, drag pages into a new
  order, turn them, delete them, save only some of them, split the result into several PDFs, or save
  every page as a picture in a ZIP. Nothing is changed until you download, every step can be undone
  (up to 100 of them), and each page keeps its own size.
- **Everything works without dragging.** Move pages with the Earlier and Later buttons, a position
  number, or Alt and the arrow keys; select with Space and Shift; turn with R; delete with Delete. The
  pages are one list for screen readers, each with a plain description, and very long documents only
  draw the pages near the screen.
- **Says what a merge keeps.** Links, comments, bookmarks and form fields come along for the pages they
  belong to; after saving, the page lists anything that could not be kept, such as attached files or
  the reading-order tags.
- **A nudge and a way back.** Drop two or more PDFs in Make smaller and it offers to put them together.
  After downloading from Organise pages, "Make it smaller" sends the new file to Make smaller.
- **Protect and clean** appears in the switch and says it is coming in the next update.
- **A prompt before you lose unsaved page edits**, in the browser and in the desktop app.

### Fixed
- **Restricted PDFs stay restricted.** A password-protected PDF whose author also limited printing or
  editing could lose those limits when compressed with the owner's password. Such files are now left
  as they are, with the reason.
- **Saving big PDFs is much faster**: a 142-page guide with 71,000 internal objects now saves in under
  half a second instead of about 10 seconds.

## [1.4.1] - 2026-12-22

### Added
- **Compress PDFs**, in the full app and the desktop app: the new **Images | PDFs** switch at the top.
  Choose what the PDF is for (Email, Website, Print or Smallest) and its pictures shrink to suit;
  text, fonts and links are never changed, so they stay sharp, selectable and searchable. Page 1 shows
  before and after. Nothing is uploaded, as with images. A PDF that would not get worthwhile smaller
  comes back unchanged, never bigger.
- **Password-protected PDFs**: give the password and the smaller copy keeps it. The password is held
  in memory for that file only, never saved or sent.
- **Open source licences**: a link under the drop zone to every licence the app ships with.

### Not changed, on purpose
- Signed PDFs, and PDFs their author locked against changes, are left as they are, with the reason.
- Files over 150 MB on phones and tablets, or 400 MB elsewhere, are refused with a message, as they
  could run out of memory.

## [1.4.0] - 2026-12-21

### Added
- **A converted tally**: "You've converted 3.7 MB of images for free using Scalir!" replaces the
  "0 bytes uploaded" line, in the embed and the full app. The total is kept on the device, counts each
  file once, and is never sent anywhere. Nothing shows until something has been converted. A sign-up
  sentence is built but off until accounts exist (build setting `VITE_SIGNUP_URL`; never in the desktop
  app).

### Changed
- **Buttons match shad.digital**: two rounded corners, white and Iris, and a line that draws itself round
  them on hover. Nothing moves for people who ask their device for less motion.
- **"Launch full app" is a proper button** in the landing pages' tool, in place of a text link.
- **The "0 bytes uploaded" line is gone.** The privacy promise stays in the drop zone.
- **A new look, shared with Shad Digital**: violet on near-black, Manrope headings and Inter text,
  both self-hosted. Scalir keeps its name and mark.
- **"What are these images for?" comes first** in the full app, on every screen size. On a phone the
  photo leads, Download all stays at the bottom, and settings open in a sheet.
- **Big batches are easier**: overall progress, sorting, and a filter for files that need attention.
- **Long file names are cut in the middle**, so the extension always shows.

### Fixed
- **The desktop app keeps its styling** under its new security policy.
- "Launch full app" no longer drops to a second line when the running total appears.
- **No bigger files.** A photo that was already well compressed could grow when converted or resized.
  It is now saved at the best quality that is smaller than the original, never below your lowest
  quality. Converting HEIC to JPG keeps its quality instead, so it may still be larger.
- **Failed files look failed**, with the reason and no Compare or Download buttons.

### Added
- **`mount()` takes start settings.** `settings: { maxDim, maxMB, qualityFloor }` presets the longest
  side, size cap and lowest quality a landing page starts with (for example full size up to 10 MB
  for the convert pages). Null or invalid values are ignored, and a setting that differs from the
  goal's clears the goal, as changing it by hand does.
- **A new tool for scalir.org's landing pages (the embed).** Pick what the images are for
  (Website, Email, Social, Smallest or Best quality) and drop them: they start shrinking at once,
  with no Optimise button. Changing the goal or the format runs them again. Fine-tune holds the
  longest side, the size cap, the lowest quality allowed and the file name prefix. Results read
  like a statement: before, after and the saving for every file, a running total, and
  "0 bytes uploaded". Built as a separate bundle (`npm run build:embed`) that a page mounts with
  `mount(el, options)`.
- **The full app at app.scalir.org**, which is also the desktop app and the self-host Docker
  image. It has three panes: the queue, before and after for the selected image, and the settings
  as a recipe whose folded groups each say their current value. It adds resize by width, height or
  percent, file name options, your own presets, a quality for one image at a time, and Donate,
  Save all to folder and Download all (ZIP) side by side in the top bar. Clear (in the queue's
  header) asks before it empties the queue. The page is `noindex`, with a canonical link to
  scalir.org.
- **The before and after divider is moved by its handle.** The round handle is a slider you can
  drag, Tab to and move with the arrow keys, Page Up and Page Down, Home and End, and a press
  anywhere on the picture still moves the divider there. The range input under the picture is
  gone, in the embed's compare dialog and in the full app.
- **"Open full app" takes your files with it.** The landing page hands the original files, the
  settings and your presets to the full app's new tab, tab to tab on your device. Nothing is
  uploaded. Only scalir.org and staging.scalir.org can hand files over, and both addresses can be
  set at build time (`VITE_FULL_APP_URL`, `VITE_HANDOVER_ORIGINS`).
- **Design tokens** in `design/tokens.json` (W3C format: primitives, semantic and component
  tiers). They generate the tool's CSS variables (`npm run tokens`). Text and control colours are
  contrast-checked in the tests, and every animation stops under reduced motion. The interface
  uses Atkinson Hyperlegible Next, self-hosted.
- **A real HEIC sample photo** among the sample photos, so "Try with sample photos" shows HEIC
  conversion too.
- Browser tests (`npm run test:e2e`, Playwright's Chromium driven from vitest) for the embed, the
  full app and the handover.

### Changed
- **The original is kept when it is already small.** When a goal's format would make an image
  that was not resized bigger, or no smaller, the original is kept as it is ("Already small, kept
  as is"), as long as it is a web-friendly format (JPG, PNG, WebP or AVIF). A format you pick
  yourself always stands, and is marked as larger when it is.
- The optimiser now lives in `apps/image-optimiser/`, ready for the Payload site in `site/`
  (Plan 2). The old landing site builds as before.
- `tauri dev` now opens the full app (`npm run dev:app`, port 1420).

### Fixed
- **Originals that are passed through no longer carry EXIF, GPS or XMP.** A copied or kept
  original is stripped without re-encoding: JPEG loses Exif, XMP, comments and anything after the
  picture (a motion photo's second file) but keeps its orientation, ICC profile and JFIF; PNG loses
  text, time and Exif chunks; WebP loses EXIF and XMP. An AVIF with Exif or XMP, or a file that
  cannot be read safely, is re-encoded instead. The size shown is the size saved.
- **The full app opens offline.** Its page is now in the service worker's precache (at the site
  root or under a sub-path).
- **Saving to a folder never replaces a file.** A taken name gets -2, -3 and so on.
- **A damaged Exif block no longer makes a good JPEG fail.**
- **File names are cleaned.** Slashes, control and right-to-left override characters and what
  Windows refuses (: * ? " < > |) never reach an output name or a ZIP entry.
- **Huge images are refused up front.** The size is read from the header and anything over 200
  megapixels is declined with a plain message instead of exhausting memory. Very large images are
  decoded one at a time.
- **WebP is decoded by the browser**, not the 2020 libwebp bundled with jSquash (CVE-2023-4863).
  JPEG, PNG and AVIF files with an ICC profile also use the browser's decoder, so wide-gamut
  colours stay right; if the browser blocks reading canvas pixels the tool says so for WebP and
  falls back to the WASM decoder for the others. libheif-js is 1.23.7.
- **Custom presets are reported as "custom"** in the full app's analytics, never by name.
- **Security headers** for the landing and the tool-only image (CSP, nosniff, referrer and
  permissions policies, HSTS on the landing only), pinned GitHub Actions, a blocking type check
  and a Content Security Policy for the desktop app.
- `npm audit`: 0 known vulnerabilities (glob and minimatch overridden for the build-time workbox).
- **File names no longer re-run anything.** Typing a prefix, a new name or a suffix, or switching
  lower case, web-safe or numbering, renames the finished files at once and keeps every result and
  every quality chosen for one image. Picking the goal or format already in force runs nothing.
- **Every file gets its own name.** Two files that would be saved under the same name (the same
  photo as JPG and PNG, saved as WebP) are told apart with -2, -3 and so on, in the list, the ZIP
  and the folder, so "Saved N files" is always true.
- **Names can't make folders or hidden files.** Slashes and leading dots in a typed prefix, new
  name or suffix are left out.
- **Download all (ZIP) on a landing page says when it fails**, and what to do: try again, or
  download the files one by one.
- **Compare always shows the current result**, even when a re-run keeps the same original again.
- **Presets saved in another tab are kept.** Saving or deleting a preset in an older full app tab
  no longer wipes out presets a newer tab added.
- **The old landing site no longer ships the sample photos.** They moved out of `public/` and are
  part of the app and embed builds only.
- The full app works fully offline with its own font (the font is precached).
- The full app lets go of the tab that opened it at once when there is nothing to hand over, and
  after 15 s when nothing arrives.
- "Open full app" with files tells screen readers it is opening the full app while it waits.

## [1.3.12] - 2026-07-10

### Added
- **Eight SEO landing pages, each with the tool built in and preconfigured for its task:**
  convert HEIC→JPG, WebP→JPG, WebP→PNG, PNG→WebP and JPG→WebP, plus compress JPEG, compress PNG
  and compress-to-100KB. Every page embeds the real optimiser preset for exactly that job (a
  convert page outputs full-size, top-quality conversions — it never silently resizes), with
  task-specific how-to steps, format fact tables, FAQs (backed by matching FAQPage structured
  data) and cross-links. Landing-page presets are ephemeral: they never overwrite the settings
  you've saved on the home tool.
- **A site footer with grouped Convert / Compress / Product link columns**, generated from the
  route registry — every page now links to every tool page.

### Changed
- **The landing site is now data-driven.** One shared route registry (`src/lib/routes.data.js`)
  feeds the app's routing/metadata, the prerender, sitemap.xml **and llms.txt** (both now
  generated — no more hand-maintained lists), and one `ToolLanding.svelte` template renders any
  landing page from content data — adding a page is a data edit, not a new component.
- **`npm run build:seo` now smoke-checks every prerendered page** (title, canonical, h1, and
  that landing pages really embed the preconfigured tool) and fails the build on any mismatch.

### Fixed
- The `softwareVersion` in the site's WebApplication structured data (index.html) had gone stale
  at 1.3.8 — corrected to the current release, and `sync-version.mjs` now keeps it in lockstep
  with package.json on every version bump.

## [1.3.11] - 2026-07-08

### Added
- **On-page SEO content across the marketing pages.** Home, Features, Download and Self-hosting now
  work the target search terms — bulk image compressor, resize and convert, compress to a target
  size, HEIC → JPG, offline/desktop, and self-hosted/Docker — into real, useful copy, with new
  sections, keyword sub-headings and scannable bullet lists.
- **FAQ accordions on every page** using native `<details>`/`<summary>` — answers are always present
  in the page (crawlable and keyboard-accessible) — backed by **FAQPage structured data** that
  mirrors the visible questions and answers.
- **A preset comparison table** on Features, **descriptive cross-page links**, and **seven supporting
  illustrations** — including a real before/after photo showing a genuine **5.8 MB → 618 KB (−90%)**
  compression — all web-ready, lazy-loaded and sized to avoid layout shift.

### Changed
- Hero and intro copy refreshed for clarity and conversion, and per-page FAQ content centralised so
  the on-page text and its structured data can never drift apart.

## [1.3.10] - 2026-07-08

### Fixed
- **Lighthouse 100 across the board — accessibility + mobile performance, on every page.**
  - *Accessibility:* added a `<main>` landmark, fixed heading order so levels never skip (hero
    steps and doc-page card titles), and underlined in-text links so they're distinguishable
    without relying on colour.
  - *Mobile performance:* the hero and nav logos were being downloaded as oversized 512px/256px
    PNGs (~334 KB) for tiny display sizes — now a single shared 192px image (~42 KB) with explicit
    dimensions and `fetchpriority`, and the service-worker registration no longer blocks render.
    Mobile LCP dropped 3.2s → 1.7s, taking Performance from 93 to 100.

## [1.3.9] - 2026-07-07

### Added
- **Search performance monitoring via Google Search Console.** The landing site is now monitored in
  Google Search through **domain verification** — search-level data (queries, impressions, clicks,
  average position) at the domain level, with **no Google scripts, tags or cookies added to the
  site** and nothing running in visitors' browsers.

### Changed
- **Privacy policy** updated to disclose the above Google Search Console monitoring.

## [1.3.8] - 2026-07-07

### Changed
- **Real page URLs for SEO.** The marketing site moved from hash routes (`/#/features`) to real
  paths (`/features`, `/roadmap`, …) so every page is an independent, indexable URL. Old
  `/#/…` links redirect automatically.

### Added
- **Per-page metadata + prerendering.** Each route is prerendered to static HTML with its own
  title, description, canonical and Open Graph tags, so search engines and AI agents get
  fully-formed pages (not an empty app shell).
- **Richer structured data** (Organization, WebSite, WebApplication, SoftwareSourceCode; per-page
  FAQ/Breadcrumb), a **multi-URL `sitemap.xml`**, an **`llms.txt`** for AI agents, and a proper
  **1200×630 social share image**.
- Staging is now `noindex` to avoid duplicate-content competition with the production site.

## [1.3.7] - 2026-07-07

### Added
- **Preview before you optimise.** Every queued image now has a **Preview** button that opens
  the before/after compare computed live from your current settings — so you can judge the
  quality *before* committing the whole batch, not just after.
- **Optimise one image, or the whole batch.** From the compare you can **Optimise this image**
  on its own (dial in its quality first) while the rest stay queued, or **Optimise whole batch**
  to run the normal size-target compression over everything.
- **Zoom & pan the compare.** Zoom the before/after inspector up to **200%** and drag to pan to
  check compression artefacts up close; the wipe stays pixel-aligned to the divider.

### Changed
- **Features page rebuilt as a landing page** — one section per feature with keyword-rich copy
  and quick "Try Scalir" jumps into the tool, for clearer structure and better SEO.

### Fixed
- **Per-page analytics.** Page views are now recorded per route on the hash-routed site —
  previously every visit registered as just the landing page. Key CTAs and buttons are also
  tagged for click analytics. *(Public site only; the desktop app, self-hosted copies and
  localhost still send nothing, and Do Not Track is honoured.)*

## [1.3.6] - 2026-07-06

### Added
- **Before/after preview.** Each optimised image now has a **Compare** button that opens a
  draggable before/after slider — wipe between the original and the optimised result to see
  exactly what the compression did.
- **Per-image quality.** In the compare view, a **quality slider** re-encodes that single image
  at a fixed quality (ignoring the batch size cap) so you can rescue an over-compressed photo
  before saving; **Apply** swaps it into the batch and it flows straight through to ZIP/Save.
- **Privacy-first analytics + privacy policy.** Cookieless, self-hosted [Umami](https://umami.is)
  usage stats on the public site only (the desktop app, self-hosted copies and localhost send
  nothing, and Do Not Track is honoured), plus a new **Privacy** page linked in the footer.

## [1.3.5] - 2026-07-02

### Added
- **Flexible resize modes.** Alongside longest-side, you can now resize by **exact width**,
  **exact height**, or a **percentage**, with one-tap **responsive width** presets
  (640 / 828 / 1080 / 1200 / 1920). Aspect ratio is always kept and nothing is ever upscaled —
  a source already smaller than your target is left untouched.

## [1.3.4] - 2026-07-02

### Added
- **Rename files.** A new **File name** field renames every output (kept between the prefix and
  suffix); leave it blank to keep the original name. Setting it switches on sequential numbering
  automatically so a batch can't collide.
- **Sliders** for **quality** and **max size** — drag or type, they stay in sync.

### Changed
- **Simpler by default.** Settings are now split into a **Simple** view (presets, max size,
  output format) with everything else tucked under an **Advanced** section, so casual use stays
  uncluttered while power users keep every dial.
- **Collapsible panels.** The Presets and Settings panels can be minimised, and the layout is
  remembered between visits.
- **Compact preset cards.** Presets show their title, description and savings at a glance; the
  full settings breakdown appears when a preset is selected or hovered.

### Added
- **Smarter output naming.** In addition to a prefix, you can now add a **suffix**, force
  **lowercase** filenames, **slugify** (turn spaces into dashes and drop unsafe characters),
  and add **sequential numbering** (e.g. `scaled_beach-photo-01.jpg`, zero-padded to the batch
  size). A live example shows how your settings shape the filename as you type.

## [1.3.2] - 2026-07-01

### Added
- **Described custom presets.** Saving a preset now takes a **title and an optional
  description**, both shown on the preset.
- **Presets are now informative cards.** Every preset — built-in or custom — is shown as a card
  with its title, description, and exactly what it applies (max dimension, max size, output
  format, quality floor) all visible inline. No hover needed, so it reads clearly on mobile.

## [1.3.1] - 2026-07-01

First slice of the **v1.3 "Web-design workflow"** milestone, shipped as its own release.

### Added
- **Remembered settings.** Your last-used options (dimensions, size target, format, quality
  floor, prefix, WebP toggle) now persist between visits, so repeat batches are one click.
  Saved locally in your browser — nothing leaves your device.
- **Custom presets.** Save the current settings as a named preset with **"+ Save current
  settings as a preset"**, then apply it from the Quick presets row any time. Custom presets
  sit alongside the built-ins and can be deleted individually.

## [1.2.1] - 2026-06-30

### Fixed
- Excluded the AVIF encoder assets from the desktop app's PWA precache, so the app build no
  longer bloats its offline cache with encoders it loads on demand.

## [1.2.0] - 2026-06-30

### Added
- **AVIF input and output**, plus **GIF, TIFF and BMP input** — bring in legacy/print-handoff
  files and re-export them as optimised web formats. (Animated GIFs use the first frame.)
- Exposed the AVIF output option in the tool and listed the new input formats.

### Changed
- SEO-focused landing page redesign.

### Fixed
- Donate button text was invisible (cyan on cyan) on the About page.

## [1.1.3] - 2026-06-29

### Added
- **Desktop auto-updater.** The Windows and Linux desktop apps now check GitHub Releases on
  launch and show an in-app "Install & restart" prompt when a newer version is available
  (updates are cryptographically signed and verified). Built on the Tauri updater plugin.

### Changed
- Consolidated the separate Windows/Linux release workflows into a single matrix
  `release.yml` so each tag publishes one complete, signed updater manifest (`latest.json`).

> **Note:** auto-update only works from builds that already include it. Existing 1.1.2 (and
> earlier) desktop installs must download 1.1.3 **once** manually; from 1.1.3 onward they
> update in place. On Linux, only the AppImage self-updates (`.deb`/`.rpm` update via their
> package manager).

## [1.1.2] - 2026-06-29

### Added
- Roadmap page (and `ROADMAP.md`) now link to the live **work-in-progress preview build**
  at scalir.shad.digital, so people can try features before they ship.
- README **"Live previews"** section documenting the two-branch deployment setup
  (`main` → scalir.org, `dev` → scalir.shad.digital) and a matching maintainer note in
  CONTRIBUTING.md.

## [1.1.1] - 2026-06-29

### Added
- **Features** page (`#/features`) listing supported formats and the technology stack
  (jSquash/MozJPEG/libwebp/libpng, libheif, Lanczos3, Web Workers, PWA, Tauri).

### Changed
- Roadmap (page + `ROADMAP.md`) now reflects **v1.1 as shipped** (parallel processing,
  Cancel, copy-through) and promotes the formats milestone to next.
- Refreshed landing-page marketing copy and added SEO metadata (description, keywords,
  Open Graph, Twitter card, canonical URL). Personal sections left unchanged.

## [1.1.0] - 2026-06-28

### Added
- **Parallel processing** — batches now run across a pool of Web Workers
  (one per core, balanced: `hardwareConcurrency − 1`, capped at 6) instead of one image at
  a time, dramatically faster on large batches. Results still render in original order.
- **Cancel** button to stop a run mid-batch; already-optimised images are kept.
- Public **Roadmap** page (`#/roadmap`) on the site and a `ROADMAP.md` at the repo root,
  outlining planned versions (parallel processing, AVIF + more formats, web-design
  workflow features) and exploratory ideas (PDF compression).

### Fixed
- Images already under the size cap **and** within the max-dimension are now **copied
  through unchanged** instead of re-encoded — re-encoding at top quality could needlessly
  enlarge or rewrite an already-compliant file. They still appear in the batch output
  (ZIP / save-to-folder) alongside the optimised images.

## [1.0.3] - 2026-06-28

### Added
- Donation link (PayPal) on the landing page, replacing the "Donations Coming Soon"
  placeholder; opens in a new tab.

### Changed
- Production domain updated to **scalir.org** across the app UI, Docker Compose, and docs.

## [1.0.2] - 2026-06-28

### Changed
- Refreshed dependencies to latest in-range versions (Vite, Svelte, svelte-check,
  Playwright, @types/node). `npm audit` reports 0 vulnerabilities.
- Pinned the package manager to **npm 11** via `packageManager` + `engines`, applied
  across local (Corepack), Docker images, and CI so all builds use the same npm.

### Added
- `dev` / `main` branching model with a documented release workflow
  (see CONTRIBUTING.md).
- `scripts/sync-version.mjs` + an npm `version` lifecycle hook that keeps
  `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` in lockstep.
- Continuous Integration workflow (`.github/workflows/ci.yml`) running type-check,
  tests, and a production build on pull requests and pushes to `dev`/`main`.
- This CHANGELOG.

## [1.0.1] - 2026-06-25

### Added
- Five one-click compression presets (Tiny/WebP, Web optimized, Email & sharing/JPEG,
  High quality, Smaller file) with typical space-saving indicators.
- Output-format control (Auto / JPEG / PNG / WebP) so presets can lock a format.
- Per-option inline hints and a collapsible "What do these mean?" help panel.
- A 4-step "How it works" card row on the homepage hero.
- GitHub community health files: Code of Conduct (Contributor Covenant 2.1),
  Contributing guide, Security policy, issue forms, and a pull-request template.

### Changed
- Filesize targeting now uses a binary search over quality to land at the highest
  quality that still fits under the size cap, instead of stepping a coarse quality ladder.

## [1.0.0] - 2026-06-24

### Added
- Initial release: in-browser bulk image optimiser — resize, compress, and convert
  (JPEG/PNG/WebP, HEIC input) entirely client-side with no uploads.
- Web Worker processing, ZIP / save-to-folder output, EXIF orientation handling.
- Desktop builds (Tauri 2) for Windows and Linux; Docker images for self-hosting.

[Unreleased]: https://github.com/therealshxd/scalir/compare/v1.4.0...HEAD
[1.1.3]: https://github.com/therealshxd/scalir/compare/v1.1.2...v1.1.3
[1.1.2]: https://github.com/therealshxd/scalir/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/therealshxd/scalir/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/therealshxd/scalir/compare/v1.0.3...v1.1.0
[1.0.3]: https://github.com/therealshxd/scalir/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/therealshxd/scalir/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/therealshxd/scalir/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/therealshxd/scalir/releases/tag/v1.0.0
