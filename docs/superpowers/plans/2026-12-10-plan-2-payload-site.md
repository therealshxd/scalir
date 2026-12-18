# Plan 2 of 3: the Scalir site on Payload

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `site/`, a Payload 3 / Next 16 site on the Shad Digital core that serves all 15 scalir.org pages at the same URLs with the same titles, descriptions, headings, breadcrumbs and FAQ markup, built from editable sections including an App section that mounts the image optimiser, plus an editable roadmap.

**Architecture:** `site/` is copied from the service boilerplate (`~/projects/business/tools/shad-digital-boilerplates/service`) and kept on the core with `core.mjs sync`. Pages gain a folder (none or `convert`) so paths like `/convert/heic-to-jpg` work through one catch-all route. Every page is a list of sections (blocks). The App section server-renders a shell, then loads `/apps/image-optimiser/embed.js` (built from `apps/image-optimiser`, copied in at build time) and calls `mount()`. A one-off import script moves today's copy word for word into the CMS, and a parity script proves the new pages match the old ones.

**Tech Stack:** Payload 3.91, Next 16.3.3, React 19.2, PostgreSQL, Tailwind 4, pnpm 10 (site); the tool stays Svelte 5 + Vite (npm); Playwright and vitest for checks.

**Spec:** `docs/superpowers/specs/2026-12-09-scalir-on-payload-design.md` (sections "Pages and URLs", "URLs to keep", "The App section", "Roadmap", "Analytics", "Verification"). Follow-ups from Plan 1, binding where they apply: `docs/superpowers/plans/2026-12-09-plan-1-followups.md`. Embed contract and host notes: `apps/image-optimiser/README.md`. Design system: `DESIGN.md`, `PRODUCT.md`, `design/tokens.json`.

**Branch:** `feature/payload-site-2`, from `feature/payload-site` (PR #48). Its pull request goes into `dev` after #48 merges.

**Progress:** Tasks 1 and 2 are done (commits 42b049d and 60bb425 for Task 1, e297a60 for Task 2). 2026-12-18: the latest Shad Digital core is synced into `site/` (core v1 plus B23 Google reviews from the Places API, B24 set-password links for new admins, B25 GitHub builds): 48 core files updated, 17 removed, the core's `.github/workflows/deploy.yml`, `scripts/release.sh` and `deploy/server.Dockerfile` added, the admin import map regenerated, `payload-types.ts` gains `invitedAt` and `passwordLink` on Users (the initial migration in Task 12 picks them up), the `package` stage and `output: standalone` (when `STANDALONE=true`) added to `site/Dockerfile` and `site/next.config.ts`. No dependency changed. Task 12 is rewritten for GitHub builds (below).

**Plan 3** (screenshots, hosting on Dokploy, app.scalir.org, switchover, Search Console) is written after this lands.

## Global Constraints

- The Shad Digital core rules (`~/projects/business/CLAUDE.md`, `core/README.md`, `core/docs/LESSONS.md` in the boilerplates repo) apply to `site/`: pnpm through Corepack; Payload, Next and React at the service boilerplate's versions; core files (`site/src/core/**` and the other paths in `site/.core-manifest.json`) are never edited in the site, and `pnpm core:check` passes; nothing queries the database at build time and every page is `force-dynamic` (no `generateStaticParams`); `pnpm build` passes with no database; a committed migration for the schema; features switched in the admin, not by environment variable; secrets by name only.
- No new npm dependencies in either app beyond what the service boilerplate already has. Ask Shad first if one seems needed.
- Every visible word on the site is editable in the admin. Alt text is required on every image.
- British English, sentence case, no em dashes in new copy and admin labels. Imported page copy moves word for word (today's wording, em dashes included); only titles, descriptions, headings and body text from the old site, never invented copy.
- URLs: the 15 paths in `apps/image-optimiser/src/lib/routes.data.js`, no trailing slash (`/features/` redirects to `/features`), one `h1` per page with today's exact text, today's exact `<title>` and meta description, canonical `https://scalir.org<path>`.
- Lighthouse 100 in performance, accessibility, best practices and SEO, mobile and desktop, on Home, one landing page and one text page (staging-style `NOINDEX` off for the SEO run).
- WCAG 2.2 AA and the Wave 4 rules in the Plan 1 constraints (contrast, 44 px touch targets, focus never hidden by the sticky header, reduced motion, plain microcopy).
- The tool is only ever loaded through the `mount()` contract; the site never imports tool source.
- Content Security Policy: allow WebAssembly with `scripts: ["'wasm-unsafe-eval'"]` in `site/src/security.config.ts` (ruling: no core change needed); no `Cross-Origin-Opener-Policy` header anywhere.
- The App section is never inside `.prose` or rich-text containers; site CSS stays in Tailwind's layers; no unlayered descendant element rules (`main a`, `.content button`) that would reach into `.scalir-tool`.
- Caching: `/apps/image-optimiser/embed.js` is served `no-cache`; `/apps/image-optimiser/assets/*` `public, max-age=31536000, immutable`.
- Design method: `impeccable` skill for every design and layout step, against `DESIGN.md` and the Wave 4 UI/UX rules (Notion page "Wave 4: UI/UX foundations (Dec 2026)").
- Cleanup: stop every dev server, `next start`, Playwright browser, background command and container you start, by PID, port or name (`docker compose -p scalir stop` for the local database); never `pkill -f`.

## Review Focus

1. An editor leaves optional App section fields empty (Payload stores `null`): the tool mounts with defaults. Test in Task 7.
2. Two App sections on one page: the bundle loads once, both mount, and the second gets a unique anchor (`tool-2`). Test in Task 7.
3. Path collisions: a page with slug `convert` and no folder, or two pages with the same folder and slug, is refused on save with a message naming the other page. Test in Task 4.
4. A draft, missing or unknown path returns the 404 page (not the home page); `/features/` answers 308 to `/features`. Test in Task 4.
5. The tool's bundle fails to load (offline chunk, CSP, JavaScript off): the page's own content still renders, the shell says "The image tool needs JavaScript to run in your browser." and there is no layout shift. Test in Task 7.

---

### Task 1: Scaffold `site/` from the service boilerplate, keeping only what Scalir uses

Shad, 2026-12-10: remove every collection the site doesn't need.

**What stays:**

| Kind | Kept | Why |
|---|---|---|
| Collections | Pages, Media, Users, FAQs, FAQ topics, Redirects, Forms, Form submissions | pages and images; admin logins; FAQ sections (FAQs link to topics); old URLs; forms stay for lead generation later (Shad, 2026-12-10), unused for now |
| Collections added later | Roadmap items (Task 8) | the editable roadmap |
| Globals | Site settings, Email, Coming soon, Header, Footer | settings, SEO and analytics; admin password-reset emails; the core's coming-soon switch (left off); navigation |
| Globals added later | the llms.txt introduction (Task 9) | |

**What goes:** Services, Posts, Categories (and the `nestedDocsPlugin` in `src/plugins/index.ts` that only served categories), Case studies, Standards, Team members, Testimonials, Subscribers (no mailing list: `mailingList` switched off in `site.config.ts`), and every optional module (careers, galleries, maps, newsletters, reviews, tiktok), with their blocks, routes, seed data, components and admin views.

**Files:**
- Create: `site/**` (copied), `site/CLAUDE.md` (from the generator, trimmed to Scalir facts and pointers to this plan and the spec)
- Delete from the copy: the collections above and their blocks (`ServicesGrid`, `StandardsGrid`, `CaseStudyCards`, `CaseStudyFeature`, `TeamGrid`, `Testimonials`, `ArticleCards`, `ContactDepartments`, `EnquirySection`, `CoverageMap`, `TrustStrip`, `StatWithText`, `Statement`, `CardGrid`, `Video`, `TikTokFeed`, `careers.tsx`), routes (`services/`, `posts/`, `careers/`, `gallery/`, the unsubscribe page path in `comingSoonPublicPaths`), their seed data in `src/endpoints/seed/`, components only they used (`PostCard`, `ServicesMenu`, etc.), the generated `PROJECT_PLAN.md` (this plan replaces it)
- Modify: `site/src/payload.config.ts` (collections and globals as above), `site/src/site.config.ts` (`modules: []`, `mailingList` off, name Scalir, domain scalir.org, description from today's home meta description, `schema.type` Organization), `site/src/core.content.ts` (pages only), `site/src/blocks/layoutBlocks.ts` and `RenderBlocks.tsx` (only the core FAQ block for now), `site/redirects.ts` (empty list), root `.gitignore` (`site/.env`, `site/node_modules`, `site/.next`, `site/public/media`, `site/public/apps`)
- [x] **Step 1:** `git switch -c feature/payload-site-2 feature/payload-site`. `rsync -a --exclude node_modules --exclude .next --exclude .env --exclude public/media --exclude private ~/projects/business/tools/shad-digital-boilerplates/service/ site/`, then in `site/`: `node scripts/new-project.mjs --slug scalir --name "Scalir" --domain scalir.org --modules none`. Do not run `git init`.
- [x] **Step 2:** Remove everything in "What goes" from `site/`.
- [x] **Step 3: Verify:** `pnpm install`, `pnpm lint`, `pnpm core:check`, `pnpm generate:types` (then confirm `payload-types.ts` has exactly the kept collections and globals: `pages`, `media`, `users`, `faqs`, `faq-topics`, `redirects`, `forms`, `form-submissions`, plus Payload's own `payload-*` collections; globals `site-settings`, `email-settings`, `coming-soon`, `header`, `footer`), and a build with no database: `PAYLOAD_SECRET=build-time-placeholder SKIP_TYPECHECK=true pnpm build`. Expected: all pass, and `grep -rn "services\|case-studies\|subscribers" site/src --include=*.ts --include=*.tsx` finds nothing outside `site/src/core/`.
- [x] **Step 4: Commit** `feat(site): Payload site from the service boilerplate, Scalir's collections only`

---

### Task 2: Site design direction (approval gate)

**Files:**
- Modify: `DESIGN.md` and `.impeccable/` (add the site surfaces), `PRODUCT.md` (site goals)
- Create: `design/comps/site-home.html`, `site-landing.html`, `site-text.html` and their PNGs at 375, 768, 1440 in `design/comps/png/`

- [x] **Step 1:** Load `impeccable` (context setup from the repo root, then its new-work/shape flow) for the site's Persuade surfaces: Home (the tool high on the page with the h1 and lead above it, proof and features below), a convert landing page (intro, tool preset for the task, steps, fact table, comparison, FAQ, cross links) and a text page (Features or Self-hosting: long-form sections, code blocks, download cards). Keep the approved world (palette, Atkinson Hyperlegible Next, statement-ledger hairlines); add the site header (sticky, with Image optimiser, PDF compressor Soon, Features, Roadmap, Download and "Open full app"), footer columns (product, convert, compress, legal, as today), section rhythm and motion that showcases the tool (reduced motion respected). Use today's real copy from `apps/image-optimiser/src/lib/` in the comps.
- [x] **Step 2:** Render the comps to PNG with Playwright from `apps/image-optimiser` (installed Chromium).
- [x] **Step 3: Stop for Shad to approve** the site comps. Tasks 3 and 5 onwards use them.
- [x] **Step 4: Commit** `feat(design): site direction and comps`

---

### Task 3: Brand, fonts, header and footer

**Files:**
- Modify: `apps/image-optimiser/scripts/tokens-css.mjs` (second output: `site/src/styles/scalir-tokens.css`, `--sc-*` on `:root`, semantic and component tiers, reduced-motion block), `apps/image-optimiser/package.json` (`tokens` writes both), `site/src/styles/brand-tokens.css` (map `--brand-*` to the Scalir semantic tokens), `site/src/fonts.ts` (Atkinson Hyperlegible Next via `next/font/local`, the variable woff2 from `design/fonts/`, weights 400 to 800, `font-display: swap`), `site/src/Header/*`, `site/src/Footer/*`, `site/src/app/(frontend)/layout.tsx`
- Test: `apps/image-optimiser/test/tokens.test.ts` (extend: the site file is generated, up to date, and has no primitive tier)

**Interfaces:** Produces `site/src/styles/scalir-tokens.css` (`--sc-*` on `:root`).

- [ ] **Step 1:** Failing test for the second token output; run `npm test -- tokens` in `apps/image-optimiser`. Expected: FAIL.
- [ ] **Step 2:** Implement the generator change; run `npm run tokens`; the test passes.
- [ ] **Step 3:** Brand tokens, fonts, Header and Footer globals' components to the approved comps (impeccable craft floor first). Header and Footer links stay editable in their globals.
- [ ] **Step 4:** `pnpm lint`, `pnpm core:check`, build with no database. Commit `feat(site): Scalir brand, fonts, header and footer`.

---

### Task 4: Page paths, routing, 404 and redirects

**Files:**
- Modify: `site/src/collections/Pages/index.ts` (fields `folder` select: none, `convert`; `breadcrumb` text, required, "Breadcrumb label"; a hidden, indexed, unique `path` text field set by a `beforeChange` hook; validation), `site/src/core.content.ts` (pages `path(doc)` = `doc.path`), `site/src/utilities/pagePath.ts` (new)
- Move: `site/src/app/(frontend)/[slug]/page.tsx` → `site/src/app/(frontend)/[...segments]/page.tsx`; `site/src/app/(frontend)/page.tsx` stays the home route
- Create: `site/src/app/(frontend)/not-found.tsx` content (editable via a `NotFound` global or Site settings fields, whichever the core offers; plain "Page not found" heading and a link home)
- Test: `site/tests/int/pagePath.int.spec.ts`, `site/tests/e2e/routing.e2e.spec.ts`

**Interfaces:**
- Produces: `pagePath(doc: { slug?: string | null; folder?: 'convert' | null }): string | null` (`home` → `/`, no folder → `/<slug>`, folder → `/<folder>/<slug>`); Pages field names `folder`, `breadcrumb`, `path`.

- [ ] **Step 1: Failing tests:**

```ts
expect(pagePath({ slug: 'home' })).toBe('/')
expect(pagePath({ slug: 'features' })).toBe('/features')
expect(pagePath({ slug: 'heic-to-jpg', folder: 'convert' })).toBe('/convert/heic-to-jpg')
expect(pagePath({ slug: '' })).toBeNull()
```

Integration (local API against the test database): saving a page `{slug: 'convert'}` with no folder fails ("This address is used by the convert folder"); saving a second `{folder: 'convert', slug: 'heic-to-jpg'}` fails naming the first page's title. E2E (Review Focus 4): `/convert/heic-to-jpg` serves the page; `/convert/nope`, `/no-such-page` and a draft page's path return 404 with the not-found page; `/features/` answers 308 with `location: /features`.

- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. The catch-all joins segments into a path and finds the published page by `path` (draft mode as the boilerplate does); missing pages go through `PayloadRedirects` then `notFound()`. Live preview and `generatePreviewPath` use `path`.
- [ ] **Step 4:** Run the tests; expected PASS. `pnpm lint`, `pnpm core:check`, build with no database.
- [ ] **Step 5: Commit** `feat(site): folder paths, catch-all route and a real 404`

---

### Task 5: Content sections

**Files:** one folder per block in `site/src/blocks/` with `config.ts` and `Component.tsx`, registered in `layoutBlocks.ts` and `RenderBlocks.tsx`:
- `PageIntro` (h1 text, lead rich text, show breadcrumb toggle): renders the only `h1` on the page plus the breadcrumb trail (Home › breadcrumb label) when the page isn't home
- `Text` (heading h2, optional subheading, rich text body allowing paragraphs, bullet lists, links and inline code, optional image with alt and caption, image side)
- `Steps` (heading, steps: title and body)
- `FactTable` (heading, optional subheading, columns, rows of cells)
- `Comparison` (heading, competitor name, rows: feature, Scalir, other; verdict)
- `CrossLinks` (heading, links: page relationship, label, optional blurb)
- `FeatureCards` (optional heading, cards: title, body, optional icon from the core icon set)
- `Note` (rich text callout, tone: info or warning)
- `Formats` (heading, input formats list, output formats list, note)
- `Code` (heading, optional intro, code text, language label, copy button with "Copied" feedback)
- `DownloadCards` (heading, cards: platform, label, file pattern, link to the latest GitHub release asset or a page, note)

Pages validation: exactly one `PageIntro` per page ("Each page needs one page intro: it holds the page's main heading.").

- [ ] **Step 1: Failing tests** (`site/tests/int/blocks.int.spec.ts`): a page without a PageIntro, or with two, fails validation with that message; each block renders its heading at h2 (the h1 only from PageIntro), via React server rendering of the components with fixture data.
- [ ] **Step 2:** Run; FAIL. **Step 3:** Build the blocks to the approved comps (impeccable craft floor; tokens only; Tailwind layers). **Step 4:** Tests pass; lint, core:check, build with no database.
- [ ] **Step 5: Commit** `feat(site): content sections`

---

### Task 6: Tool start settings beyond goal and format

Today's landing pages preset more than the format: the convert pages run at full size up to 10 MB, `/compress-image-to-100kb` at 1280 px, under 0.1 MB, quality floor 50.

**Files:**
- Modify: `apps/image-optimiser/src/embed.ts` (`MountOptions.settings?: { maxDim?: number | null; maxMB?: number | null; qualityFloor?: number | null }`, `null` or invalid values ignored), `src/tool/start.ts` (`StartSettings.settings`), `src/tool/session.svelte.ts` (start applies the goal, then the format, then `settings` through `sanitise`; any setting that changes a goal-owned field clears the goal, as `update` does), `README.md` (contract), `CHANGELOG.md`
- Test: `test/session.test.ts`, `test/e2e/embed.e2e.test.ts`

- [ ] **Step 1: Failing tests:** start `{ format: 'jpeg', settings: { maxDim: 100000, maxMB: 10 } }` gives outputFormat `jpeg`, `maxDim` 100000 (full size), `maxMB` 10, goal `null`, and `describeSettings` reads "Full size, under 10 MB each, saved as JPG."; start `{ settings: { maxMB: 0.1, maxDim: 1280, qualityFloor: 50 } }` applies all three; `{ settings: { maxMB: null, maxDim: -1 } }` is ignored. E2E: `mount(el, { format: 'png', settings: { maxDim: 100000, maxMB: 10 } })` shows the PNG format pressed and the full-size description.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** `npm test`, `npm run check`, `npm run test:e2e` pass. **Step 5: Commit** `feat(tool): mount() start settings for page presets`

---

### Task 7: The App section

**Files:**
- Create: `site/src/apps/registry.ts`, `site/src/blocks/AppSection/config.ts`, `Component.tsx` (server: shell), `AppMount.client.tsx` (client: loader), `site/scripts/apps-build.mjs` (builds `apps/image-optimiser` with `npm ci && npm run build:embed` and copies `dist-embed/` to `site/public/apps/image-optimiser/`), `site/src/app/(frontend)/apps-headers` wiring in `next.config.ts` for the caching rules
- Modify: `site/src/site.config.ts` (`analytics.events`: the tool's event names `images-added`, `optimise`, `optimise-single`, `compare-opened`, `download-zip`, `save-folder`, `preset`, `goal`, `format`, `open-full-app`, `sample-photos`), `site/src/security.config.ts` (`scripts: ["'wasm-unsafe-eval'"]`), `site/package.json` (`apps:build`, run before `dev` and `build` when the copy is missing or stale)
- Test: `site/tests/e2e/app-section.e2e.spec.ts`

**Interfaces:**
- Produces: `type AppId = 'image-optimiser' | 'pdf-compressor'`; `registry: Record<AppId, { name: string; status: 'live' | 'soon'; base: string; roadmapPath?: string; Shell: React.FC<ShellProps>; jsonLd: () => object }>`; block fields `app` (live apps only), `goal` (select, optional), `format` (select, optional), `fitWithin` (number, optional; empty means the goal decides; a "Full size" checkbox sets 100000), `maxMB` (number, optional), `qualityFloor` (number, optional), `showFullApp` (checkbox, default on), `rememberSettings` (checkbox, default off; on for Home), `anchor` (text, default `tool`), `note` (optional text shown above the tool, today's `toolNote`).
- Consumes: `mount(el, options)` from `/apps/image-optimiser/embed.js` (Plan 1 contract plus Task 6 `settings`), core `track()`.

Behaviour: the server renders the Shell (the embed's idle layout: question, goal pills and format row in their starting state, the drop zone with its text, at the embed's measured height per breakpoint, no `h1`). The client loader imports the bundle once per page (module-level promise) when the shell nears the viewport or the visitor drops or picks a file (a file dropped on the shell is passed as `initialFiles`), then calls `mount` with the block's values (`null` → absent) and `track` bridged to the core's `track()`. Second and later sections on a page get anchors `tool-2`, `tool-3`. If the import fails, the shell shows "The image tool needs JavaScript to run in your browser." (with a `<noscript>` twin) and nothing else on the page changes.

- [ ] **Step 1: Failing e2e tests** (against `pnpm dev` with a seeded test page): the shell's text is in the server HTML; after scroll the tool mounts and "Try with sample photos" completes 4 rows; CLS ≤ 0.01 across the swap (PerformanceObserver); null fields mount with defaults (Review Focus 1); two App sections load `embed.js` once and anchors are `tool` and `tool-2` (Review Focus 2); blocking `embed.js` leaves page content and shows the fallback message (Review Focus 5); a convert page's section starts on JPG at full size; no request carries image bytes; the response headers for `embed.js` and an asset match the caching rules; the CSP header includes `'wasm-unsafe-eval'` and HEIC sample conversion works under it.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Tests pass; lint, core:check, build with no database (the build runs `apps:build` first).
- [ ] **Step 5: Commit** `feat(site): the App section`

---

### Task 8: Roadmap

**Files:**
- Create: `site/src/collections/RoadmapItems.ts` (title, description rich text, status select: shipped, in progress, next, later; app select from the registry plus "Scalir"; shipped version or date, optional; order), `site/src/blocks/Roadmap/config.ts` and `Component.tsx` (heading, statuses to show, app filter, layout grouped by status)
- Test: `site/tests/int/roadmap.int.spec.ts`

- [ ] **Step 1: Failing tests:** the block's query returns items filtered by the chosen statuses and app, ordered by status then order; rendering groups them under their status label.
- [ ] **Step 2:** FAIL. **Step 3:** Implement to the comps. **Step 4:** Pass; lint, core:check, build. **Step 5: Commit** `feat(site): editable roadmap`

---

### Task 9: SEO, structured data and site-wide files

**Files:**
- Modify: `site/src/app/(frontend)/[...segments]/page.tsx` and home route (`generateMetadata` passes the SEO tab title and description verbatim; canonical from `pagePath`), the layout (site-wide `@graph`: core Organization and WebSite, plus WebApplication and SoftwareSourceCode from the registry with `softwareVersion` read from `apps/image-optimiser/package.json` at build time, matching today's `index.html` fields), a `BreadcrumbList` JSON-LD from PageIntro's breadcrumb label on every page but home, `site/src/core.content.ts` (`extraLlmsSections`: today's `llms.txt` introduction paragraph and "Key facts" list, edited in a site-owned `LlmsIntro` global), `site/public/sw.js` (clean-up worker: on install `skipWaiting`, on activate delete every cache, unregister itself, then reload open pages via `clients.matchAll` and `navigate`), `site/public/registerSW.js` (no-op), the hash-URL redirect script in the layout (`#/features` → `/features`, as today's `App.svelte`); `site/public/` gets today's `og.png`, `favicon.ico`, `favicon-32.png`, `favicon-256.png`, `apple-touch-icon-180.png` and `pwa-*.png` copied from `apps/image-optimiser/public/` (same URLs; no web manifest on scalir.org, it moves to app.scalir.org)
- Test: `site/tests/e2e/seo.e2e.spec.ts`

Ruling: sitemap priority is per collection in the core (home always 1.0); pages get 0.8, so `/privacy` moves from 0.6 to 0.8. Search engines ignore priority.

- [ ] **Step 1: Failing tests** against a seeded HEIC page and home: exact title, description, canonical, one h1, `BreadcrumbList` with Home and "HEIC to JPG", `FAQPage` with the page's questions, the site-wide graph's four types with today's values; `/robots.txt` allows `/` and lists the sitemap; `/sitemap.xml` lists exactly the published pages; `/llms.txt` starts with today's heading, introduction and key facts; `/sw.js` contains the unregister logic; `/og.png`, `/favicon.ico` and `/apple-touch-icon-180.png` answer 200; `/#/features` lands on `/features`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement. **Step 4:** Pass; lint, core:check, build. **Step 5: Commit** `feat(site): SEO, structured data, llms.txt and the old service worker clean-up`

---

### Task 10: Content import

**Files:**
- Create: `site/src/seed/scalir/` (`pages.ts`: the 7 bespoke pages transcribed word for word from `apps/image-optimiser/src/lib/{Home,Features,Roadmap,SelfHosting,Download,About,PrivacyPolicy}.svelte` into section data; `landing.ts`: generated from `routes.data.js` + `landing/content.ts`; `faqs.ts`; `roadmap.ts` from `Roadmap.svelte` and `ROADMAP.md`, plus "PDF compressor: shrink PDFs in your browser, the same private way", status next, app pdf-compressor; `navigation.ts`: header and footer links; `settings.ts`: site name, SEO defaults, Umami card for `https://analytics.scalir.org` with the website id left `TODO:` for Shad), `site/scripts/import-scalir.ts` (local API; idempotent by path; `pnpm import:scalir`); the old illustrations uploaded from `apps/image-optimiser/public/img/` as Media with the old alt text (Plan 3 replaces them with screenshots)
- Test: `site/tests/int/import.int.spec.ts`

- [ ] **Step 1: Failing test:** after the import on an empty test database: 15 published pages whose paths, SEO titles, descriptions and PageIntro h1s equal `routes.data.js` and the old pages' `h1`s; each landing page has an App section with its preset (from `toolPreset`, e.g. HEIC to JPG: format jpeg, full size, 10 MB; 100 KB: 0.1 MB, 1280 px, floor 50) and `note`; FAQs placed on their page (one page per question); the roadmap has the PDF compressor as Next; running the import twice changes nothing.
- [ ] **Step 2:** FAIL. **Step 3:** Implement and transcribe. **Step 4:** Pass. **Step 5: Commit** `feat(site): import today's content`

---

### Task 11: URL parity

**Files:**
- Create: `site/scripts/parity.mjs` (serves the old site's `build:seo` output from `apps/image-optimiser/dist` on port 4501, crawls it and the new site (default `http://localhost:3000`) for the 15 paths plus `/robots.txt`, `/sitemap.xml`, `/llms.txt`; compares status, title, meta description, canonical, `h1` text, breadcrumb items, FAQ questions, the site-wide graph's types and key values, sitemap URL set; prints a table and exits non-zero on any difference not in its documented allow list: sitemap priority and `lastmod`, `llms.txt` line wrapping, JSON-LD key order)

- [ ] **Step 1:** Write the script; run it against the imported local site. Expected: exits 0 with the allow-listed differences shown.
- [ ] **Step 2:** Fix any real difference in the content or templates (not by widening the allow list).
- [ ] **Step 3: Commit** `test(site): URL parity with the old site`

---

### Task 12: GitHub builds, CI and docs

Changed 2026-12-18 (Shad Digital, B25): nothing is built on the server. GitHub builds the site, starts it against an empty Postgres, and uploads the finished app to Dokploy, which only unpacks and starts it (core `docs/LESSONS.md` → GitHub builds; shared rules in `~/projects/business/CLAUDE.md`). The old plan, a Dockerfile Dokploy builds from the repository, is dropped.

**Files:**
- Modify: `site/Dockerfile` (build context the repo root: stage 1 `node:22` npm builds `apps/image-optimiser`'s embed; stage 2 the boilerplate's pnpm build of `site/` with `dist-embed` copied to `public/apps/image-optimiser/`; the `package` stage and `STANDALONE` build argument are already in from the 2026-12-18 core sync; keep the boilerplate's `runner` stage only as the fallback it is). `.dockerignore` at the root for the site image. Standalone output traces only what is imported: the embed bundle in `public/apps/` is copied by the `package` stage's `public/` line, so check `/apps/image-optimiser/embed.js` answers from the standalone start
- Create: `.github/workflows/deploy-site.yml` at the repository root, a copy of the core's `site/.github/workflows/deploy.yml` (GitHub reads only the root's `.github/workflows`; the core file stays in `site/` untouched). It needs the core's workflow to accept a site in a folder: **the core patch** `core-patch-deploy-site-dir.patch` (repository variables `SITE_DIR=site` and `DOCKER_CONTEXT=.`; Shad's lead applies it to `core/`, then `core.mjs sync`). Until that lands the copy carries the same four edits by hand, marked as such. Add a `paths:` filter to the copy (`site/**`, `apps/**`, `.github/workflows/deploy-site.yml`, `package*.json`) so a docs or desktop-only push doesn't build the site (the free plan's minutes are shared)
- Modify: `.github/workflows/ci.yml` (a `site` job: pnpm install, lint, core:check, `test:int` against a Postgres service; the build and the start-up check are the deploy workflow's job, which also runs on pull requests into `main`), root `README.md`, `site/README.md` (local setup: `docker compose -p scalir up -d`, `pnpm install`, `pnpm migrate:create initial` once, migrate, `pnpm import:scalir`, `pnpm dev`), `site/docs/deployment.md`, `CHANGELOG.md`
- Create: `site/src/migrations/<timestamp>_initial.ts` (+ JSON) via `pnpm migrate:create initial` under `script -qfc`, checked for unwanted renames and for new `users` columns `invited_at` (the core's B24); `site/.release-exclude` only if Shad chooses a lean `main` (see "Questions for Shad")

- [ ] **Step 1:** Create the initial migration; `NODE_ENV=production pnpm payload migrate` on an empty local database succeeds. Check it also runs on an empty Postgres (GitHub's start-up check applies every migration to one).
- [ ] **Step 2:** Workflow: the build runs the root-context Dockerfile's `package` stage (`STANDALONE=true`), packages `app.tar.gz` and `deploy/server.Dockerfile`, starts the app on an empty Postgres until `/next/health` answers, then fetches `/` and `/convert/heic-to-jpg`. Check with GitHub's run on a pull request (no local Docker build: the 8 GB machine, and GitHub's build is the gate). The run's start-up check must also request `/apps/image-optimiser/embed.js` (extend the copy's "Start it" step; report it to the core if it's generally useful).
- [ ] **Step 3:** Repository settings: secrets `DOKPLOY_URL`, `DOKPLOY_API_KEY`; variables `DOKPLOY_STAGING_APP_ID` (set when the staging app exists, Plan 3), `DOKPLOY_APP_ID` (at the switchover), `SITE_DIR`, `DOCKER_CONTEXT`. Names only in docs.
- [ ] **Step 4: Commit** `build(site): GitHub builds, CI job, docs and the initial migration`

---

### Task 13: QA and wrap-up

- [ ] **Step 1:** `pnpm qa:crawl`, `pnpm qa:a11y` on all 15 pages; fix findings.
- [ ] **Step 2:** Lighthouse (`pnpm qa:lighthouse`, median of 3 after a warm-up, `next start` with `NOINDEX` unset) on Home, `/convert/heic-to-jpg` and `/self-hosting`, mobile and desktop: 100 in all four categories. Fix and re-run.
- [ ] **Step 3:** impeccable `critique` and `audit` on Home, a landing page and a text page against the approved comps; fix material findings.
- [ ] **Step 4:** All checks: site lint, core:check, `test:int`, e2e, build with no database, parity script; tool `npm test`, `check`, `test:e2e`. Commit `chore(site): QA fixes`.
- [ ] **Step 5:** Stop for Shad's review. The controller runs impeccable's finish reviewer and documenter, the whole-branch review and `/security-review` before handing over.

---

## Questions for Shad

1. **A lean `main`?** (asked 2026-12-18) The shared rule says `main` holds only what is built and deployed, changed by a release pull request (`dev`'s files minus `.release-exclude`), never by a merge. Scalir is a public open-source repository whose `main` is the project's face, the source of the `vX.Y.Z` tags that build the desktop installers and GitHub Releases, and where contributors read the tool's tests, `CONTRIBUTING.md` and CI. Recommendation: **don't** apply the lean `main` to Scalir. The rule's reasons (a server building a client's private repository, a client seeing only their site) don't apply: GitHub builds from a Docker context, so extra files on `main` cost the server nothing; tags must sit on commits that contain the tool's tests and the release workflow; a release commit per promotion would break `git log --follow` and the `dev` to `main` ancestry that the tag and CHANGELOG flow relies on; and contributors' pull requests target `dev`, not `main`. Keep the existing model (`feature/*` to `dev` to `main`, merged forward, tagged on `main`), with the core's deploy workflow triggered by pushes to `dev` (staging) and `main` (live) as it is. If Shad wants the rule anyway, the cost is: a root `.release-exclude`, `scripts/release.sh` at the root, tagging from release commits, and no more merging `dev` into `main`. Decision wanted before Plan 3's switchover.

2. **Split the app and the site into two repositories?** (asked 2026-12-18, Shad: "we might want to split the app and website into different repos") Proposal, with the options, the embed route, history, PR #48, secrets, Dokploy apps and the order of steps: `docs/superpowers/specs/2026-12-18-split-app-and-site.md`. Recommendation: split now, before Task 3, keeping `therealshxd/scalir` as the tool's repository and moving `site/` to a new repository that takes the built embed from a pinned GitHub Release of the tool. If Shad agrees, question 1 is answered too (lean `main` for the site, not for the tool) and Task 12 and Plan 3 change as the proposal lists. Nothing is done until Shad decides.
