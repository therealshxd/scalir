# Scalir on Payload: design

Date: 2026-12-09. Status: draft, for Shad's approval.
Concept mock-up (landing page with the tool as hero, and the full app):
https://claude.ai/artifact/Q7LfVYsdubJV5b1yk1uo5y, with a copy of its source in
`docs/superpowers/specs/2026-12-09-mockup/` (`Main.dc.html` is the landing page, `App.dc.html` the
full app; open them in a text editor, the colours and copy are inline). It is the visual
direction, not pixel-exact: spacing and type are the builder's within it.

**Look:** Scalir's own brand replaces the service boilerplate's neutral theme: the current palette
(`src/app.css`: ground `#0f1115`, panel `#181b22`, line `#2a2f3a`, text `#e6e8ec`, muted `#9aa3b2`,
accent `#22d3ee`, success `#38c172`), the current logo and icons, Inter for text. Set through the
core's brand tokens so the site, the email templates and the admin preview agree. The tool bundle
reads the same values as CSS variables.

## Why

Scalir (scalir.org) is a static Svelte site today: 15 pages generated from a route list and a
content file, with the image optimiser embedded in them. Every word lives in code, so every content
change is a code change and a release.

Shad wants:

- the site on the Shad Digital core (Payload 3, Next 16, Postgres), so pages are built from
  sections in an admin;
- the tool to be one of those sections, so it can be placed and moved freely;
- room for more tools on scalir.org, starting with a PDF compressor (next on the roadmap);
- a landing page on every page that puts the working product at the top, with simpler controls
  and an "Open full app" mode for the advanced layout;
- real screenshots in place of the drawn illustrations.

The search traffic Scalir has built up must survive the move.

## Goals

1. Every URL scalir.org serves today keeps working, with the same title, meta description,
   canonical, `h1`, breadcrumb and FAQ markup (list under "URLs to keep").
2. Pages are made of sections, editable in the admin: every visible word, every image with alt
   text.
3. An **App section** places any registered app on any page, with that page's starting settings
   (the HEIC to JPG page starts on JPG).
4. The image optimiser gets the simpler controls from the mock-up, and an **Open full app** link
   to the full app at **app.scalir.org**, with the three-pane layout and a Donate button next to
   Download.
5. A **roadmap** edited in the admin as entries, shown by a Roadmap section with one look. The PDF
   compressor goes in as "Next".
6. Real screenshots of the new tool replace the seven drawn illustrations.
7. A second app (the PDF compressor) can be added later by building its bundle and registering it,
   with no change to the site's pages or sections.

## Non-goals

- Building the PDF compressor (it is only a roadmap entry and a "Soon" item in the tool switcher).
- Changing the image engine (`src/core/`: rules, codecs, EXIF, naming). Only the UI around it changes.
- Changing how the desktop app is released or updated (GitHub releases, `latest.json`).
- Accounts, payments, usage limits.
- New keyword pages. The 15 pages move as they are; new ones are content work for later.

## Anti-goals (a failure even if it works)

- Any page that ranks today changing its URL, title, description or `h1`, or losing its FAQ or
  breadcrumb markup.
- Images leaving the device. Payload must never receive, store or log a visitor's image.
- Two copies of the tool UI (one for the site, one for desktop and self-host) to keep in step.
- The tool waiting on the database or on React to become usable: the drop zone shows from the
  server-rendered HTML and works as soon as its bundle loads.
- Returning visitors stuck on the old site because the old service worker keeps serving it.

## Constraints

- **The core's rules** (`~/projects/business/tools/shad-digital-boilerplates`, its `PLAN.md`,
  `core/README.md`, `core/docs/LESSONS.md`, and `~/projects/business/CLAUDE.md`): pnpm, Payload
  and Next at the boilerplates' versions, core files copied in by `core.mjs sync` and never edited
  in place, nothing queries the database at build time (`dynamic = 'force-dynamic'`), a committed
  migration for every schema change, features switched in the admin, secrets by name only.
- **The tool stays Svelte** (approach A, chosen by Shad). The same tool code serves the website,
  the Windows and Linux desktop app (Tauri), and the tool-only Docker image for self-hosters.
- **Deployment:** Dokploy on the Shad Digital VPS, as for client sites, with nothing built on the
  server (Shad Digital, 18 December 2026): GitHub builds the site, starts it against an empty
  Postgres and uploads the finished app to Dokploy (the core's `deploy.yml`, B25). `dev` deploys to
  scalir.shad.digital (noindex, as today), `main` to scalir.org. Each app has a 1 GB memory limit
  and auto-deploy off. Daily database backups as for client sites (LESSONS → Database backups).
- **Performance:** the home page is the tool. Today every page scores 100 on all four Lighthouse
  categories, mobile and desktop (v1.3.10); the new site keeps that.
- **Design method** (Shad, 2026-12-09): design and layout work uses the `impeccable` skill and
  Shad Digital's UI/UX learnings (Notion, "Wave 4: UI/UX foundations (Dec 2026)"). PRODUCT.md,
  DESIGN.md and the design tokens (W3C format, three tiers) live at the repo root and are shared
  by the tool and the site.

## Approaches

How the tool gets onto Payload pages:

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Keep the tool in Svelte, build it as a standalone bundle, and mount it from a React section | One tool for the site, desktop and self-host. A small Svelte runtime ships with the tool bundle |
| B | Rewrite the tool in React inside the site | One framework, but the desktop and self-host builds need rewriting too, or two tools drift apart |
| C | Put the existing tool in an iframe | Quickest, but poor for search and screen readers, separate styling, and per-page settings are awkward. Ruled out |

Shad picked A on 2026-12-09.

## Design

### Repo layout

This repo becomes two parts:

```
apps/image-optimiser/   the current Vite + Svelte app, moved here unchanged at first:
                        engine (src/core), UI, Tauri desktop app, tool-only Dockerfile, tests
site/                   the Payload site, copied from the service boilerplate with its core
docs/                   this design, the plan
.github/workflows/      CI and desktop releases, paths updated
```

A future app is `apps/<id>/` with the same contract (below). `apps/image-optimiser` keeps npm
for now (its lockfile, Tauri and release workflow depend on it); `site/` uses pnpm like every
boilerplate. They share no `node_modules`; the site consumes the tool only as built files.

Moving the app into `apps/image-optimiser/` is a pure move in its own commit, with CI, the release
workflow, the Dockerfiles and the `Launch Optimiser (WSL).cmd` / `run-wsl.sh` paths fixed in the
same commit, so history follows with `git log --follow`.

### The app contract

Every app builds an **embed bundle** besides its own standalone build:

- `apps/<id>` → `pnpm|npm run build:embed` → `dist-embed/`: `embed.js` (ES module), its CSS,
  workers and WASM codecs, file names hashed except `embed.js`'s loader.
- `embed.js` exports `mount(element, options) → { destroy() }`. `options`:
  - `mode`: `'embed'` (the section) or `'full'` (the full app);
  - the app's own starting settings (for the image optimiser: `goal`, `format`);
  - `persist`: whether settings are saved to and loaded from `localStorage` (on for the home page
    and the full app, off for landing pages, as today);
  - `showFullApp`: whether the "Open full app" control shows (it opens the app's full-app URL,
    below);
  - `track(event, data)`: the site's analytics function, so events go through the core's `track()`.
- The bundle uses only its own scoped CSS and design tokens passed as CSS variables, so it looks
  right on the site and in the desktop app.

**Security headers:** the codecs are WebAssembly, which the core's content security policy does
not allow today (`script-src` has no `'wasm-unsafe-eval'`). The core gets a `wasm?: boolean`
option in `SiteSecurity` that adds it, changed in `core/` and synced as the core README says (no
migration needed), and Scalir's `security.config.ts` sets it. Workers are already allowed
(`worker-src 'self' blob:`).

The site's Docker build (run by GitHub's workflow, never on the server) builds each app's embed bundle first (a build stage per app) and copies it
to `site/public/apps/<id>/`. Files under `/apps/` are served with long-lived immutable caching
except the loader.

`site/src/apps/registry.ts` lists the apps: id, name, status (`live` or `soon`), the fields an App
section shows for it, its server-rendered **shell** (below), and its structured data
(`WebApplication`, version from the app's `package.json`).

### The App section

A block in the site's section library (`site/src/blocks/AppSection/`), usable on any page:

- **App:** chosen from the registry (only `live` apps).
- **App settings:** the registry's fields for that app. For the image optimiser: starting goal
  (Website, Email, Social, Smallest, Best quality) and starting format (Auto, JPG, PNG, WebP,
  AVIF).
- **Show "Open full app":** on by default.
- **Remember settings:** on for the home page, off for landing pages.
- **Anchor:** defaults to `tool`, so existing `#tool` links and "Try Scalir" still land on it.

Rendering:

1. The server renders the app's **shell**: the idle state of the embed (heading, goal and format
   controls in their starting state, the drop zone and its text) as plain HTML at the size the
   live tool will take. Crawlers see the tool's words; there is no layout shift.
2. A small client component imports `/apps/<id>/embed.js` once it is visible or the visitor
   interacts with the shell (dropping a file on the page counts), and calls `mount` in place of
   the shell. A file dropped before the bundle is ready is handed over on mount.
3. One page loads one bundle, however many App sections it has.

### Image optimiser: the new UI

The engine is unchanged; `Tool.svelte` is redesigned as in the mock-up and split into smaller
components.

**Embed mode (the section):**

- "What are these images for?" with five goals. Four map to today's presets: Website = `web`,
  Email = `email`, Smallest = `tiny`, Best quality = `high`. Social is new: 1080 px, under 0.5 MB,
  JPG. A line under the goals says what the goal does in numbers and words.
- "Save as": Auto, JPG, PNG, WebP, AVIF as one row of buttons.
- Dropping or choosing files starts the batch; there is no Optimise button. Changing the goal or
  format after a batch re-runs it on the same originals.
- Results: a running total (before to after, percentage saved), one row per file finishing in
  turn, then "Download all (ZIP)" (and "Save all to folder" where the browser supports it) and
  "Add more". Each row has Compare and Download.
- "Try with sample photos" loads four bundled, licensed sample photos and runs them, so a visitor
  sees the result without their own files. One exists (`scripts/assets/`, Pexels); the builder
  picks three more from Pexels (a large JPG, a PNG with transparency, a HEIC from a phone or one
  converted from a Pexels JPG), each recorded with its source URL and licence in
  `apps/image-optimiser/samples/LICENCES.md`. Each sample is kept under 2 MB so the demo is quick.
- Drop anywhere on the page sends files to the tool.
- "0 bytes uploaded" shows while it runs.
- **Fine-tune** opens sentences with the numbers in them: fit within N px on the longest side,
  keep each file under N MB, never let quality drop below Good / Better / Best (mapped to quality
  floors 60 / 70 / 80), start file names with a prefix (live example of the name).
- Animations: rows slide in, bars fill, the total counts down. All of them are off under
  `prefers-reduced-motion`.

**Full mode: the full app at app.scalir.org** (Shad, 2026-12-09):

- app.scalir.org serves the tool's standalone build in full mode: the same static build as the
  tool-only Docker image, no Payload, no database. It is where the PWA installs from and works
  offline. Later apps live at paths on it (`app.scalir.org/pdf`); the image optimiser keeps the
  root.
- **Open full app** from a section:
  - with no files added: a link to `https://app.scalir.org/?goal=…&format=…`, carrying the
    section's current goal and format;
  - with files added: opens app.scalir.org in a new tab and hands it the original files,
    settings and custom presets with `postMessage` once the app says it is ready. Presets the
    full app doesn't have yet are added (matched by name), so presets saved on scalir.org before
    the move reach the full app the first time someone opens it with files. Presets that never
    make that trip stay on scalir.org; that is accepted. Both sides check the other's
    origin (scalir.org and its staging host only). The app re-runs the batch, so results match.
    If the browser blocks the new tab, it falls back to the plain link and says the files need
    adding again.
  - The files go from one browser tab to another on the same device: nothing is uploaded, and
    "0 bytes uploaded" still holds.
- app.scalir.org is `noindex` with a canonical to `https://scalir.org/`, so it never competes with
  the home page in search.
- **Top bar:** brand (links back to scalir.org), the app switcher (Images; PDFs marked Soon),
  batch totals, **Donate** (the PayPal link from the About page, opens in a new tab) next to
  **Download all (ZIP)**. The desktop app and the self-host image show the same bar.
- Three panes: the queue (thumbnails, before and after sizes, saving), the before/after view of
  the selected image with a draggable divider and per-image quality ("Adjust quality", today's
  Compare), and settings in folding groups: what they are for, size (resize by longest side,
  width, height, percent, or keep size), format and quality (including "Switch to WebP when it is
  clearly smaller"), file names (prefix, new name, suffix, lower case, web-safe names, numbering),
  and my presets (save, use, delete).
- The desktop app and the tool-only Docker image are the same full-mode build, with the desktop
  updater banner as today.

**Kept from today:** parallel workers, folder picking and saving where supported, ZIP download,
saved settings, custom presets (existing ones in `localStorage` still load), HEIC/TIFF/GIF/BMP
input, AVIF encoders loaded on demand.

### Pages and URLs

The site's `pages` collection gains a **Folder** field (none, or `convert`) next to the slug; a
page's path is `/<slug>`, `/<folder>/<slug>`, or `/` for the page whose slug is `home`. Paths are
unique (checked on save). The frontend uses one catch-all route for pages
(`app/(frontend)/[...segments]/page.tsx`) plus the home route; the core's path registry
(`site/src/core.content.ts`) builds paths the same way, for the sitemap, `llms.txt`, redirects and
SEO previews. No trailing slashes; `/features/` redirects to `/features`.

Each page carries: title and description (the core's SEO tab, filled with today's exact values),
a **breadcrumb label** (today's `crumb`), and its sections. Breadcrumb and FAQ markup come from
the core (breadcrumbs, the FAQ section's `FAQPage`). Site-wide markup stays on every page, as
today's `@graph` is: Organization and WebSite from the core, WebApplication and
SoftwareSourceCode from the app registry, emitted from the layout (not from the App section).

**Headings:** every page keeps exactly one `h1`, with today's text, from the Page intro section.
On every page with a tool, the intro (`h1` and lead) sits above the App section, as in the mock-up.
The App shell and the mounted tool never render an `h1`.

**Content moves word for word.** Titles, descriptions and `h1`s are copied exactly; body copy keeps
its wording and headings and only its layout changes to the new design. Rewriting copy is a
separate, later job, so a ranking change can be traced to one cause.

**Sections Scalir needs** (from today's pages; the builder settles names and fields):

| Section | Used for |
|---|---|
| App | the tool, at the top of every page that has one |
| Page intro | `h1`, lead, breadcrumb (landing pages lead with the intro, then the App section) |
| Text | `h2`, optional subheading, paragraphs, bullets, optional image (Features, Home, landing prose) |
| Steps | numbered steps (Home "how it works", landing steps) |
| Fact table | label/value rows (landing `factTable`) |
| Comparison table | Scalir against other tools (today's `Compare.svelte`) |
| Formats | supported input and output formats |
| Code | commands to copy (Self-hosting's Docker options) |
| Download cards | desktop builds and Docker, links to the latest GitHub release |
| Cross links | related tools (landing `crossLinks`) |
| Roadmap | below |
| FAQ | the core's FAQ section and collection |
| Feature cards | short cards (the three under the tool in the mock-up) |

Home, Features, Roadmap, Self-hosting, Download, About and Privacy are rebuilt from these sections.
The eight landing pages are built from a repeatable pattern: intro, App section with their preset,
then their sections and FAQ.

**Seeding:** a one-off import script reads `routes.data.js`, `landing/content.ts` and the copy in
the bespoke Svelte pages, and creates the pages, FAQs and roadmap entries. It runs against staging
and production once; after that the admin is the source of truth and those files are deleted.

### URLs to keep

| URL | After the move |
|---|---|
| the 15 page URLs | Payload pages, same paths |
| `/robots.txt` | the core's (live, noindex on staging) |
| `/sitemap.xml` | the core's: the same 15 URLs, home 1.0, privacy 0.6, the others as today |
| `/llms.txt` | the core's, with today's introduction and "Key facts" as editable text |
| `/og.png`, favicons, `apple-touch-icon-180.png`, `pwa-*.png` | same files in `site/public` |
| `/img/*.webp` (the seven illustrations) | 301 to the screenshot that replaced each |
| `/manifest.webmanifest`, `/sw.js`, `/registerSW.js` | `/sw.js` kept as a clean-up worker (below); the manifest moves to app.scalir.org |
| app.scalir.org (new) | the full app; `noindex`, canonical to scalir.org |
| `#/features`-style hash links | the same client redirect as today, in the site layout |
| `/app.html` | not served today (the landing build only emits `index.html`), so nothing to keep |
| any other path | 404 page (today unknown paths show the home page; a real 404 is better for search) |

### Service worker and offline

The old site registered a Workbox service worker that precaches the whole app and answers page
loads from that cache. With the full app moving to app.scalir.org, offline use and the installable
PWA move there too (its own Workbox worker and manifest, as the current build already has).

On scalir.org, a new `/sw.js` replaces the old worker at the same URL (so installed copies pick it
up on their next visit), deletes the old Workbox caches, and unregisters itself. scalir.org then
has no service worker, so admin edits always show at once. People who installed the old PWA keep
an icon that opens scalir.org, which still has the tool at the top; the site's tool section
suggests installing from app.scalir.org for offline use.

Tested by loading the current production build in a browser, then serving the new site on the same
origin and reloading: the new site must show within one reload.

### Roadmap

A `roadmap-items` collection: title, description, status (Shipped, In progress, Next, Later), app
(from the registry, or "Scalir" for the whole site), version or date shipped (optional), and order.
A Roadmap section shows entries filtered by status and app, as cards grouped by status (the look in
the mock-up). `/roadmap` is an intro plus Roadmap sections; the section can go on any page (Home
shows "Next"). Seeded from today's `Roadmap.svelte` and `ROADMAP.md`, plus "PDF compressor:
shrink PDFs in your browser, the same private way", status Next. `ROADMAP.md` on GitHub then
points to `/roadmap`.

The tool switcher (the nav item and the full app's switch) lists registry apps; a `soon` app shows
with a "Soon" label and links to its roadmap entry.

### Screenshots

A Playwright script in `site/scripts/screenshots.mjs` captures the new tool on the staging site
with the sample photos, at 2x, and saves WebP files with keyword names (the old names where the
subject is the same). They are uploaded as Media with alt text and placed in the sections.

| Replaces | Real screenshot |
|---|---|
| bulk-image-compression-before-after | the before/after view in the full app on a real batch |
| private-in-browser-image-optimiser | the tool mid-batch with the browser's network panel showing no uploads |
| compress-images-for-web-workflow | the goal and format controls with results |
| resize-images-online-lanczos | an oversized photo resized, with its dimensions |
| convert-heic-to-jpg-iphone | a HEIC batch converting on the HEIC to JPG page |
| self-hosted-image-compressor-docker | a terminal running `docker compose up` beside the tool on localhost |
| desktop-image-compressor-windows-linux | the desktop app on Linux (captured here); Windows from Shad |

The network panel and terminal shots are captured by hand where Playwright can't. `scripts/seo-images.mjs`
is deleted. Sample photos must carry a licence allowing reuse (the Pexels photo already in
`scripts/assets/` is one).

### Analytics

The core's Umami card, pointed at the existing `analytics.scalir.org` instance. The tool's current
event names (`images-added`, `download-zip`, `save-folder`, `preset`, and the rest in
`src/lib/analytics.ts`) are kept, sent through the core's `track()`, so existing reports keep
working. New events: `goal`, `format`, `open-full-app`, `sample-photos`.

### Hosting and cutover

Today scalir.org, scalir.shad.digital and analytics.scalir.org all resolve to the Shad Digital
VPS (the same server as shad.digital), so the current static site is already a Dokploy app there.
Claude does the Dokploy work with `dokploy.py`, as for client sites (Shad, 2026-12-09): finds the
current apps and their Umami instance first, creates the new ones, saves any passwords it creates
in `~/.config/dokploy/scalir-secrets.env`, and sets up the backups. Shad changes DNS (only
app.scalir.org and the staging host are new; scalir.org stays on the same server, so the switch is
a domain move inside Dokploy) and submits the sitemap in Search Console and Bing.

1. Dokploy: a Postgres database and the site app for staging (`dev` → scalir.shad.digital,
   `NOINDEX`) and production (`main` → scalir.org), each app with a 1 GB memory limit and
   `autoDeploy: false`, deployed by GitHub (repository secrets `DOKPLOY_URL`, `DOKPLOY_API_KEY`,
   variables `DOKPLOY_STAGING_APP_ID`, `DOKPLOY_APP_ID`, `SITE_DIR`, `DOCKER_CONTEXT`). Daily
   backups to `db-backups` under `scalir/<environment>`, keeping 14, proved by a manual run.
2. app.scalir.org: the tool-only image (`apps/image-optimiser/Dockerfile`) as its own Dokploy
   app, from `main`, with a staging copy from `dev` on a shad.digital host (noindex). The same
   image is what self-hosters run; the desktop releases carry on unchanged.
3. Build and check on staging (Verification).
4. Switch scalir.org to the new app. Keep the old static image deployable for a quick rollback for
   two weeks. Today's scalir.org is built on the server by Dokploy's auto-deploy on each push to
   `main`: that moves to GitHub builds at the switchover at the latest (auto-deploy off; the old
   image is rebuilt by hand only if the rollback is needed).
5. After the switch: submit the sitemap in Search Console and Bing, and watch coverage and
   rankings for the 15 URLs for four weeks.

## Verification

- **URL parity:** a script crawls production (old) and staging (new) for every URL in "URLs to
  keep" and compares status, title, description, canonical, `h1`, breadcrumb and FAQ markup, and
  robots/sitemap/llms contents. Any difference fails, except the ones listed in this design.
- **The tool:** the engine's vitest suite passes unchanged. Playwright checks that the embed
  renders on Home and the HEIC page (starting on JPG); sample photos run and download; a dropped
  file runs; "Open full app" with files opens app.scalir.org (staging host in tests) with the same
  files and settings, and without files carries the goal and format in the link; messages from any
  other origin are ignored; Donate opens the PayPal link.
- **Builds:** the site builds with no database; the desktop app and tool-only image build from
  `apps/image-optimiser`.
- **Performance:** Lighthouse on Home and one landing page, no worse than the baseline measured
  before starting.
- **Service worker:** the upgrade test above.
- **Accessibility:** the core's `qa:a11y` on every page, and keyboard use of the tool (goals,
  format, fine-tune, full app, before/after divider).

## Left to the builder

- Section names, field names and component structure, within the table above.
- Exact animation timings and the shell's markup, as long as there is no layout shift.
- Which core optional modules are switched on (none are needed beyond the defaults and FAQs).
- How the embed bundle's CSS is scoped.
