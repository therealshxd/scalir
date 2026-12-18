# Lessons learned

Everything that cost time on Shad Digital builds (24k Security and We Want More Techno, October
2026), what caused it, and where the code already handles it. Read this before changing
infrastructure, migrations, forms, email, SEO, analytics or deployment. Most items are already
fixed in the code: the point is not to undo the fix.

This file is part of the core (shad-digital-boilerplates/core/docs/LESSONS.md), so every site has
the same one. Add a lesson there and sync it.

## Build and runtime

| Problem | Cause | Handled by |
|---|---|---|
| Docker build fails reaching the database | Next pre-renders pages at build time, and Dokploy's build can't reach Postgres | Every page is `dynamic = 'force-dynamic'`, no `generateStaticParams`, nothing queries the DB at build. Keep it that way. |
| Docker build fails: `/app/public` not found | An empty `public/` folder isn't kept in git | `Dockerfile` runs `mkdir -p public` before building |
| Docker build runs out of memory | The type-check step needs more memory than the VPS has free | `SKIP_TYPECHECK=true` in the Docker build (`next.config.ts`); type-check locally with `pnpm build` before pushing |
| Migrations never run on the server | Payload only applies `prodMigrations` when it boots | `src/instrumentation.ts` (core) boots Payload on server start (`getPayload({ config, cron: true })`) |
| Scheduled jobs never run | Payload's crons only start when booted with `cron: true` | Same file. Seeds and builds don't start them, by design. |
| A scheduled publish never goes out, or its job fails with `Invariant: static generation store missing in revalidatePath` (Shad Digital, 2026-11-19) | Two faults in a row. "Schedule publish" queues its job on Payload's `default` queue, and `jobs.autoRun` only ran `nightly`, so nothing ever picked it up. Once it does run, it runs from the cron with no web request behind it, where Next's `revalidatePath` throws; thrown from an `afterChange` hook, that undoes the publish | Add `{ cron: '* * * * *', queue: 'default' }` to `jobs.autoRun`, and call `revalidatePath` through a helper that catches (`src/utilities/expirePath.ts` on Shad Digital, as `expire` does for tags in `core/hooks.ts`). To test: schedule one, set its `wait_until` back in `payload_jobs`, and watch `has_error`. Publishing straight away from the admin was never affected. **Still to fix in the service and music boilerplates and the sites built from them** |
| A page's whole content vanishes when a setting is switched off (Shad Digital, 2026-11-21) | The setting put `data-chain="off"` on `<html>`, and the page's own script treats every `[data-chain]` element as a place to draw, so it emptied the document | Give attributes on `<html>` and `<body>` a prefix no script selects on (`data-sd-chain`). Before adding a data attribute high in the page, search the scripts and CSS for selectors that would match it |
| A content migration that copies a document into its versions fails with `column … is of type enum__x_v_… but expression is of type enum_x_…` (Shad Digital, 2026-11-21) | Every select field has an enum type of its own per table, and the versions table's is a different type from the collection's, though the values are the same | Carry a select's value across as text: `"col"::text::"enum__x_v_version_col"`, reading the target's type from `information_schema.columns.udt_name` |
| A document made by SQL is missing from its list in the admin (Shad Digital, 2026-11-21) | With drafts on, the admin lists and opens the latest row of the versions table, and SQL made only the collection's row | Write the latest version too: `_x_v` with `latest = true` (and `autosave = false`, the older latest rows set to `latest = false`), its block tables with `_uuid` set to each block's id and `_path` with `version.` in front (`version.layout`: left as `layout`, the admin opens the page with no sections and saving it would lose them, found a day later), a block's own lists copied under the new block rows by that `_uuid`, and `_x_v_rels` with `version.` in front of each path. `src/migrations/20261122_155635_charity_prices_budget_bands.ts` on Shad Digital has a `versionFrom` that does it for any collection. Check it against a version Payload saved for the same document: every unchanged table should match row for row |
| Local pages show old settings after a seed or a change made in SQL (Shad Digital, 2026-11-21) | The dev server keeps `unstable_cache` results in `.next/dev/cache/fetch-cache` across restarts, and nothing told it the database changed | Stop the dev server, delete `.next/dev/cache/fetch-cache`, start it again. Check `<html>`'s attributes or a known value before trusting a local screenshot |
| `pnpm seed` runs migrations first (Shad Digital, 2026-11-21) | Payload applies pending migrations when it boots in production mode, and the seed boots it | Expect a new migration to run on the old content before the seed replaces it. To test a content migration on seeded content: seed, `payload migrate:down`, then `payload migrate` |
| The staging refresh fails with `out of shared memory … increase max_locks_per_transaction`, the second time it runs (Shad Digital, 2026-11-21) | It dropped staging's old schema and restored live's in one transaction, which holds a lock on every table, index, sequence and toast table of both: about 7,400 on a site with 456 tables, against Postgres's 6,400 (64 a transaction × 100 connections). The first refresh passed because staging was empty | The refresh job empties staging in a step of its own, then restores and scrubs in one transaction (`deploy/refresh-staging.compose.yml`). A failed restore leaves staging empty with its app stopped: run it again. A site near 750 tables will need `max_locks_per_transaction` raised on staging's Postgres as well. To read a job's log without SSH: `docker.getContainersByAppNameMatch` (`appName=… appType=docker-compose`) gives each container's exit code, and Dokploy's `/docker-container-logs` socket its lines |
| `pnpm start` stops and asks about "dev mode" | Plain `pnpm seed` uses schema push and leaves a `dev` row in `payload_migrations` | Seed production-like databases with `NODE_ENV=production ALLOW_SEED=true pnpm seed` |
| Local build has `localhost` in sitemaps and canonicals | `NEXT_PUBLIC_*` variables are inlined at build time when set. Locally `.env` sets it. | Harmless locally. The Docker build doesn't set it, so the server reads the real URL at runtime. |
| Coming soon page breaks on a fresh install | It read the database | Each boilerplate's coming soon page reads its wording through the cached global, with defaults, and never fails on an empty database. Never let it depend on content existing. |
| A plain HTML design ported under Tailwind lost its link underlines and its list bullets (shad.agency, 2026-11-26) | Tailwind's reset (preflight) runs before the design's CSS and takes off what the design got from the browser's defaults: `text-decoration` on links, `list-style` on lists, heading sizes | Put those defaults back after the design's CSS (`a { text-decoration-line: underline }`, the lists that had bullets), then compare every section with the design by size: Playwright measuring each section's height in both pages finds what a screenshot hides |
| Wrong font widths compared with the design | `next/font/google` served a different build of the font than Google Fonts' CSS | Self-host the design's exact `.woff2` files with `next/font/local` (`src/fonts.ts`) |
| Some pages under a section needed a different shell (no menus) without moving the section's other routes | One root layout per route group; the core's route files sit at fixed paths in `(frontend)` | A second route group with its own root layout for just those pages, sharing a `SiteShell` component: `(campaign)/who-we-help/[audience]/[campaign]` sits beside `(frontend)/who-we-help/[...slug]`, and Next picks the two-segment route over the catch-all. Moving between the two groups is a full page load (shad.digital campaign pages, 2026-11-03) |

## Migrations

| Problem | Cause | Handled by |
|---|---|---|
| `migrate:create` hangs in scripts | It asks, for each new table/enum, whether it was renamed | Run it in a terminal and answer (usually "create"). From a non-interactive shell: `(for i in $(seq 1 120); do printf '\r'; sleep 0.15; done) \| script -qfc "pnpm migrate:create <name>" /dev/null`, then check the output for unexpected renames. |
| Multi-line text defaults stored with indented lines | Payload's generator indents every line of the SQL, including inside string literals | `scripts/migrate-create.mjs` (what `pnpm migrate:create` runs) rewrites them as `E'...\n...'` |
| `down` fails: constraint does not exist | Constraints on tables already dropped with CASCADE | Same script adds `IF EXISTS` to `DROP CONSTRAINT` / `DROP INDEX` |
| `down` fails adding a required column back | `ADD COLUMN ... NOT NULL` with existing rows | Hand-edit `down`: add with a default, copy data back, then drop the replacement (see 24k's `contact_cards` migration) |
| A migration fails on a site that already has the global: column `..._link_label` contains null values | A new required link on a global adds a `NOT NULL` column with no default, and the global's row already exists. It passes on an empty database | Hand-edit `up`: `ADD COLUMN ... DEFAULT '<the right wording>' NOT NULL`, then `ALTER COLUMN ... DROP DEFAULT` (ET Roofing `phase_2_sections`). Check for other required columns on existing rows while you're there |
| `down` fails removing a new option from a list | Rows still use the value, as `down` converts the column back to the old options | `DELETE` (or update) the rows using the value first (ET Roofing `phone_tap_event`: Google Ads conversions) |
| Data lost when a field changes shape | Generated migrations only change schema | When replacing fields, write the data copy into `up` before the drops (24k: email list to contact cards) |
| A hasMany relationship becomes an array of rows | The generated SQL drops the `<table>_rels` column | Before it: copy `<table>_rels` rows (`path` = the field) into the array table (`_order`, `_parent_id`, a 24-character `id`), and `_<table>_v_rels` (`version.<field>`) into `_<table>_v_version_<array>` (serial `id`, `_uuid`), or the admin's latest draft loses them; delete the old rels rows (WWMT drops: products to items) |
| `generate:types` fails on a fresh project | `src/migrations/index.ts` is imported by the config | The boilerplate ships an empty `index.ts`. Never delete it. |
| A deleted migration left its tables behind, and every later `migrate` failed: module not found | The migration was applied locally, then its file deleted before `migrate:down`; `index.ts` still imported it and the tables stayed | Roll back first (`payload migrate:down`), then delete the `.ts`, the `.json` and its two lines in `index.ts`. If it's too late: drop its tables and enums and its `payload_migrations` row by hand on the local database (shad.digital campaigns, 2026-11-03) |
| A script run to put old content back before testing a data migration ran after the migration instead | With `NODE_ENV=production`, `getPayload` applies pending migrations as it starts (`prodMigrations`), so `payload run` migrated first, then the script changed the content | After `migrate:down`, set the old content up while the migration is still applied (or with `DISABLE_AUTO_MIGRATE=true`), roll back again, then `payload migrate` with nothing in between (shad.digital get in touch, 2026-11-05) |
| Content must change on live but nobody can log in | No admin credentials in the session | A hand-written content migration using `payload.update` that only touches content still in its seeded state (24k: `legal_pages`). Pass `context: { disableRevalidate: true }`. |
| A staging site had to be re-seeded and nobody working on it held its admin login | The seed button needs an admin, and the boot seed only runs on a site with no pages | A one-off migration that runs the seed on a request of its own (so its own transaction: a failure rolls back, is logged, and the server still starts), guarded four ways: staging only (`NOINDEX=true`), the site has pages, the content is older than this seed (a page or value every later seed makes is missing), and no page was edited since it was made. It must follow, not share, any migration whose schema the seed needs. Rehearse each guard and a failing seed locally first (Shira `reseed_staging`, 2026-11-16) |
| A content migration crash-loops the server that is several migrations behind | The local API (`payload.find`, `create`, `update`) reads and writes with the latest schema, so it queries tables a later migration adds. It passes on the machine that made it (schema up to date) and on staging when each release deploys on its own, and fails on live when one release brings it with a later migration (shad.digital `get_in_touch_form`, 2026-11-06: the old container kept serving while the new one exited). A read of an empty table fails too, so a fresh database can't run such a migration either | Write content migrations in plain SQL against the tables as they are at that migration (its `.json` snapshot lists them): the main row, its blocks, and the `_<collection>_v` version row with `latest = true` and its blocks (`_uuid` = the block's id). The local API is safe only in the newest migration. Rehearse a release on a copy of live, or rebuild live's state locally (main's migrations and seed in a worktree, then the branch's migrations) and diff every table (WWMT `shop_pages`, 2026-10-25) |
| A fresh install can't run the early content migrations: `column … does not exist` (Shad Digital, 2026-11-27) | The same cause: a content migration's `payload.find`/`update` reads today's schema, so on an empty database it queries columns a later migration adds | Guard each content step with a plain SQL check for saved rows and skip it when there are none: the seed writes today's content anyway (shad.digital's `src/utilities/migrationGuards.ts` → `hasRows`). Prove it by running every migration, then the seed, against a new empty database in the local Postgres |
| A scheduled job stopped running for good after a deploy: events sat Queued with no attempts (shad.digital's CRM, 2026-11-27) | Payload marks a job `processing` while it runs; a server stopped mid-run (every deploy, and the CRM and scheduled-publish jobs run every minute) leaves it so. The runner only takes jobs not processing, and the scheduler won't queue a task while one is waiting or running, so that task never runs again | `src/core/jobs.ts`: the core's `instrumentation.ts` releases jobs left processing for over 15 minutes when the server starts and every 5 minutes. Proved by inserting a processing job dated an hour back and restarting: released, and the queued event went out. A row's own lease (an outbox row set to Sending by hand has none) must count as free too |
| A data-only migration was missing its JSON snapshot | It was deleted as "empty"; every other migration has one and the next `migrate:create` diffs from the latest | Keep it. With no schema change it is the same as the one before: copy that one back (shad.digital, 2026-11-26) |
| A placeholder page needed its whole content replaced on live | A sentence swap can't add sections | Check in code that the rich text is still exactly as seeded, write the new one, save the old in `payload_kv` and restore it in `down` (shad.digital's `cookie_policy_content`). Read live's current content from its public API first (`/api/pages?where[slug][equals]=…&depth=0`) to match it exactly |

## Payload gotchas

- **Uploads over 10MB fail with a proxy** (`src/proxy.ts`): Next buffers each request body behind a proxy and keeps only `experimental.proxyClientMaxBodySize` of it (10MB by default; the log says "Request body exceeded 10MB"), so a phone video arrives cut off and Payload answers 500. Payload then has its own limits: 20MB a file (`upload.limits.fileSize`) and 50MB a request (`upload.requestSizeLimit`). Raise all three together (the boilerplates: 100MB a file).

| Problem | Cause | Rule |
|---|---|---|
| Select field values forced to draft/published | A field named `status` on a collection with drafts collides with `_status`'s Postgres enum | Never name a field `status` on a drafts collection (`vacancyStatus`, `reviewStatus`) |
| A case study that saved as a draft was refused on publish, naming a field the admin doesn't show (shad.digital stories, 2026-11-26) | Fields kept hidden (`admin.hidden`) after a redesign still validate, and only on publish: a draft save skips the required checks. An old row whose service had been deleted failed "required" | A field kept only to hold old content gets `validate: () => true` on it and every field inside it (a custom `validate` replaces Payload's own, `required` included, with no schema change). Test such a change by publishing, not by saving a draft |
| A relationship populates with only some fields | `defaultPopulate` limits populated fields | Include everything renderers need, including `_status` (used to hide links to drafts) |
| Request context wiped mid-request | Local API calls with both `req` and `context` replace `req.context` | In hooks, call the Local API without `req` when you pass a `context` (`src/fields/link.ts`) |
| Labels saved with values baked in | `afterRead` hooks also run when the admin loads a document, and the admin saves what it loaded | Never overwrite stored fields in `afterRead`; add derived keys instead (`phoneHref`, `phoneNumber`) |
| Secret wiped when saving unchanged | In `beforeChange`, `previousValue` has already been through `afterRead`, so it is masked | Read the stored value from `siblingDocWithLocales` (`src/core/secrets.ts`) |
| Type error on field-level access | `authenticated` is typed for collection access | Field access: `adminOnlyField` (`({ req: { user } }) => isAdmin(user)`, `src/core/access.ts`) |
| Valid-looking upload rejected | Payload checks file contents against the MIME type (a fake PDF fails) | Catch the 400 and return a field error (`/next/apply`) |
| Form builder: anyone can POST submissions over REST | The plugin's default `create` access is public | `create: nobody` (`src/core/plugins.ts`); visitors send through the server action in `src/core/forms/actions.ts`, which validates, rate-limits and checks Turnstile or reCAPTCHA |
| Form email recipients visible to the public | The `emails` field is readable through the forms API and passed to the browser | Field access on `emails` (`src/core/plugins.ts`) |
| `[phone]` and similar placeholders ignored | Form builder only replaces `{{field}}`, and leaves unknown `{{x}}` as `x` | Contact tokens use square brackets, filled in `beforeEmail` |
| Pasted HTML ran code in the admin (a risk found while building the Table section's paste, shad.digital 2026-12-02) | HTML set as `innerHTML` on an element of the live page loads its images and fires their `onerror`, even while the element is detached | Parse pasted or fetched HTML with `new DOMParser().parseFromString(html, 'text/html')`: its document is inert, nothing loads or runs. Read text out of it, never insert its nodes (`src/core/post-sections/table.ts`, tested) |
| Next.js crash: function called from the server is on the client | Every export of a `'use client'` file becomes client-only | Keep shared helpers in plain modules (`src/utilities/*`) |

- **A custom document page** (`admin.components.views.edit.default.Component`, WWMT's order page) replaces Payload's form but keeps its header: add `SetDocumentStepNav` for the breadcrumb, and `tab: { condition: () => false }` with `hideAPIURL` to drop a lone tab bar. It also opens inside drawers (a join field's table): `useDocumentDrawerContext().drawerSlug` says so, and `router.refresh()` there refreshes the page underneath, not the drawer, so show it read-only with a link to the full page. Reload after an action with `router.refresh()` inside `startTransition`, keeping buttons off until it's done.
- **Filter tabs above a list** (`beforeListTable`) must be plain `<a>` links: with `next/link`, Payload's list provider keeps the previous filter and puts it back on the next search or sort. Custom `Cell`s don't get the row link; wrap them in one when the `link` prop is true.
- **Collections whose changes have rules** (orders): `disableBulkEdit: true`, or bulk Edit skips every rule in the custom actions. Their action endpoints should require `Content-Type: application/json` and a same-site `Origin`: without `serverURL` or `csrf` set, Payload accepts the admin cookie from any same-site page.
- **Removing a select option** (an enum value): `migrate:create` converts the column to text and back, so add an `UPDATE` moving the old value between the two, or the migration fails on existing rows. Relabelling `createdAt` by defining the field needs `index: true`, or the migration drops its index.
- **Never catch a database error inside a migration** (Shad Digital, 2026-11-02): Payload runs each migration in a transaction; a caught error leaves it aborted, the commit quietly rolls everything back, and the migration is still marked as run, so the server starts on a schema that isn't there. Catch only `ValidationError` (from `payload`: a refused save, checked before any SQL) and rethrow the rest.
- **The Local API can't see a table its own migration made**: `payload.updateGlobal` (and other saves) read through another connection, which can't see a table created earlier in the same, unfinished migration ("relation does not exist"). Put content that needs a new table in a second migration after the one that makes it (Shad Digital `quote_recommendations_defaults`).
- **A custom page in a menu group** (WWMT's Orders dashboard): Payload's menu lists only collections and globals, and within a group collections come before globals. A collection with no fields that never holds a record, whose `admin.components.views.list.Component` is the page, sits wherever it's placed in the config's collections; its read access decides who sees it (create, update and delete `() => false`, `graphQL: false`, `hideAPIURL`). Add up a dashboard's numbers in SQL, not by loading every order: `to_char(created_at AT TIME ZONE 'Europe/London', 'YYYY-MM-DD')` groups by UK day.
- **Counts that change with each sale don't belong on a collection with drafts**: publishing an older draft writes its stale number back (WWMT: a drop's bundles sold). Count from the orders instead (cancelled ones left out, so cancelling frees them), with the parent's row locked (`SELECT … FOR UPDATE`) inside the order's transaction so two payments at once both see the other.
- **`not_equals` includes empty values** in Payload's Postgres adapter (`IS NULL OR <> value`): a new checkbox filtered with `{ field: { not_equals: true } }` needs no data migration, where `equals: false` would leave out every existing row.
- **Relationship chips are cut off at 150px** (`.relationship--multi-value-label__content`). When the useful part is at the end of the title (variants: "WWMT logo tee · Black / M"), give the field an `admin.className` and lift the `max-width` in `custom.scss`; Payload's own styles are in a lower `@layer`, so plain CSS wins.
- **`trailingSlash: true` breaks every image** (Mr Wardrobes keeps WordPress's addresses, 2026-11-10): Payload 3.91 supports the setting (`withPayload` passes it on, and the admin's and API's addresses end in a slash) but ends upload addresses with one too (`/api/media/file/photo.jpg/`). Next keeps files without a slash and redirects, and `next/image` refuses a redirect: 400 for every image, while pages look fine in the build. An `afterRead` hook on each collection with uploads takes the slash off `url`, `thumbnailURL` and each size (`stripFileSlash`, `src/core/fileUrl.ts`). Next adds the slash to links and canonicals by itself; the core writes it in the sitemap, llms.txt, redirects and structured data through `canonicalPath` (`src/core/canonical.ts`, on when `site.trailingSlash` is), and a site's own absolute addresses need it too. Scripts calling the API need it (`/api/pages/`, `/next/health/`) or must follow the 308.
- **A `hasMany` text field (a list of words) left out of a REST update keeps its old values**
  (shad.agency build-preview, 2026-11-29): Payload stores them by position in their own table,
  apart from the block or row they belong to, so replacing a block without its list leaves the
  previous run's words showing. When an update replaces a whole page, send every such list, `[]`
  when unused (`WORD_LISTS` in shad.agency's `payload.mjs`)
- **The template's `defaultLexical` has only paragraphs, bold, italic, underline and links**, and every rich text field inherits it: no headings or lists in the / menu, pasted formatting dropped, and a field whose stored content holds a node the editor lacks (a seeded heading or list) shows "Something went wrong: Lexical error #17" in the admin (WWMT's privacy policy, 2026-10-27). Give `defaultLexical` the full set (headings from h2, lists, quote, rule, upload, align, indent, text styles, both toolbars), so fields add only what's special (a post's Blocks) and seeded content always loads. Every renderer then has to handle every type: Payload's JSX converters already apply alignment and indent but draw uploads as an unlazy `<picture>` (use the site's image component, with `sizes` from the caller); the news feed's HTML converters write relative upload URLs (make them absolute); and the form builder's email serializer has no converter for uploads, rules, alignment or indent (prints "unknown node"), so form email messages, and photo captions (no photos in a photo's caption), take the editor minus those features (`rootFeatures.filter` by `feature.key`). Rich text outside `prose` needs its own heading and list styles, as Tailwind's reset makes them plain text. Then `pnpm generate:importmap`. The core now has all of this: `siteEditor` and `lexicalWithout` (`src/core/editor.ts`), `uploadConverter` and `uploadToHtml` (`src/core/richText.tsx`), form email messages narrowed in `corePlugins()`, and a field adds only what's its own (`[...rootFeatures, BlocksFeature(...)]`).

## Performance (mobile Lighthouse 84 to 98)

| Problem | Fix |
|---|---|
| Every first visit fetched the page twice (600–850 ms) | `withPayload` sends `Critical-CH: Sec-CH-Prefers-Color-Scheme` on every URL. `next.config.ts` limits it to `/admin/:path*`. **Biggest single win.** |
| Every visitor downloaded the admin bar and called `/api/users/me` | The layout renders `AdminBar` only when a `payload-token` cookie exists |
| ~28 KB of menu library for one dropdown | `src/Header/ServicesMenu.tsx`: a small disclosure menu (keyboard, Escape, outside click) |
| Hero image discovered late | Next 16 replaced `priority` with `preload`. `MediaImage` sets `preload`, `fetchPriority="high"` and `loading="eager"` for `priority` images. |
| Large images | `images.formats: ['image/avif', 'image/webp']`; hero at `quality={60}` under its dark overlay (allowed qualities: `images.qualities`) |
| Tried, made things worse | Not preloading fonts: LCP unchanged, text later, small layout shift. Keep `next/font` preloading. |

| Music page Lighthouse mobile 75, best practices 79 | SoundCloud's player loads 1.2 MB of script and sets a test cookie the moment the page opens. Every music player (SoundCloud, Mixcloud, Bandcamp, Spotify, Apple Music) shows a cover the player's size and loads on a press, like YouTube (WWMT `PlayerEmbed`): 75 to 93, best practices 100 |
| Video posters downloaded full size, uncached | A `<video poster>` loads with the page even with `preload="none"`. Route it through `/_next/image?url=…&w=750&q=60`: AVIF or WebP, half the size, cached |
| Label font competing with the hero | A third font used only for small labels needn't be preloaded (`preload: false` in `next/font`); keep the heading and body fonts preloaded |
| Lighthouse scores a few points low right after a deploy | The first request for each image size and quality makes it in the optimiser. Run each page twice and read the second (WWMT: 92 then 96 on the home page) |
| Local Lighthouse under WSL fills the project with Chrome profiles | chrome-launcher makes its profile in the working folder, named `C:\Users\<you>\AppData\Local\lighthouse.*` (about 9 MB each). SMEA committed 46 of them before noticing. Run `npx lighthouse` with its working folder set to a temporary one (`cwd`), and pass `--output-path` there too. A long `TMPDIR` path also stops Chrome starting ("waiting for dynamic debugging port") |
| One local Lighthouse run isn't a result | On WSL a page swung from 74 to 90 between runs. Take the median of three after a warm-up run |
| PageSpeed Insights answers 429 | The keyless API shares one daily quota. Run the same test locally: `npx -y lighthouse@12.8.2 <url> --chrome-flags="--headless=new --no-sandbox"` with `CHROME_PATH` set to Playwright's Chromium (`~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome`); add `--preset=desktop` for desktop |
| Style and layout 1 s on a phone, every small change ~17 ms (shad.digital, 2026-11-26) | A rule of the form `:root:not(:has(main .hero)) *` (styling everything under a `:has()` element) makes Chrome restyle the whole page after any change to it: each letter of a heading writing on, each SVG drawn. Ask the `:has()` of the element being styled (`.site-header:not(:has(~ main .hero))`): 0.3 ms. `:has()` itself is cheap; `X:has(…) *` is not. Measure with a loop of insert, `getComputedStyle`, remove under 4x CPU throttling, with and without the rule |
| Script that measures between writes (layout thrashing) | Read every `getBoundingClientRect` / `getComputedStyle` first, then write. `getTotalLength()` on a path you just made forces a restyle too: work the length out from the shape when you can |
| A cookie banner as the phone's largest paint, late | Drawn only after hydration (its answer lives in localStorage, which the server can't read). The core keeps the answer in a `cookie-consent` cookie as well and `<Analytics stored={await storedConsent()} />` sends the banner with the page |
| Local simulated LCP far worse than live | Lighthouse's simulation counts every script that ran before the largest paint. Locally scripts arrive at once and run before first paint, so they count; on the server they run after it. Judge locally with `--throttling-method=devtools`, and the simulated number on the live site |
| Render-blocking stylesheet | `experimental.inlineCss` in `next.config.ts` puts it in the page: first paint ~1.9 → 1.0 s on throttled 4G (shad.digital). Costs ~45 KB more per page (the styles come twice) and no cached stylesheet; the admin pages grow too. Needs `style-src 'unsafe-inline'` (the core's policy has it). Compare screenshots before and after. On live it helped some pages and not others: the bigger page let its scripts run before the first paint, which the simulation counts (home 96 → 99, About 99 → 90–96). Measure every main page before and after |
| "Legacy JavaScript" and "unused JavaScript" in Next's framework chunk | Next's own 1.4 KB polyfill module and React's runtime: no supported way to remove them, and neither counts towards the score |
| The largest words waited for a heading to write itself on (shad.digital home, LCP 3.3 s) | What sits under a heading that types on was hidden (`opacity: 0`) until the typing reached 60%, about 2.5 s on a slowed phone. On phones show it at once and let only the heading type on |
| A list page's first picture was the largest paint, and lazy | `next/image` is lazy unless told otherwise. The first card of a list page (case studies, the blog) takes `priority` (`preload`, high priority, eager); only the first, or it competes with the rest of the page |

Desktop scores 100. On mobile, a full-bleed photo hero sits around 95–98 on
Lighthouse's simulated slow 4G; the last points would need a design change.

## SEO, GEO and accessibility

- **Titles:** a title typed in the SEO tab is used exactly as written. Otherwise "Page title | Company". Appending the company name to typed titles doubled it when the client renamed the company.
- **"Hide from search engines"** on every SEO tab: noindex plus left out of the sitemap. Use it for placeholder legal pages until the real wording is in.
- **Sitemap:** one `src/app/sitemap.ts` (core), built per request from the collections in `src/core.content.ts`. While `COMING_SOON` is on it lists only the home page. Never use `next-sitemap`: it bakes the build's address into the file.
- **Links to unpublished pages are hidden** (`hrefFor` checks `_status`), so a page in draft leaves no dead links in menus and the footer.
- **Structured data:** LocalBusiness (with services as an offer catalogue, team as employees, description and slogan from content) plus WebSite on every page; Service, BlogPosting, JobPosting and breadcrumbs on detail pages; one FAQPage per page from its FAQ sections (see below). Put the business name next to every `@id` reference.
- **FAQs are a collection, and each question is on one page only.** Typed into each section, the same question ended up on several pages and was marked up as FAQPage more than once, which Google's guidelines say not to do. Each question (question, topic, answer) is chosen in one page's FAQ section; the section's `filterOptions` leaves out questions used elsewhere and a custom `validate` names the page that has one (Payload's own message only lists ids). Where a question is used is read from the pages and services themselves (published and draft, `src/utilities/faqPlacements.ts`), not stored, so it can't drift; it also fills "Shown on" in the FAQs list (admin only: it reads every page). `filterOptions` isn't told which collection the page is in, so the block library is built per collection (`layoutBlocks('pages')`). Each page then outputs one FAQPage from its own sections; `/llms.txt` lists the FAQs. An "All questions" FAQ page was tried and dropped: it repeats every question. Topics are a collection too (Homepage, one per service kept in step by Services hooks, custom ones from the dropdown's +). Remove a service's topic in `beforeDelete`: by `afterDelete` the database has already unlinked it. Don't make an FAQ section require questions: an empty section on an existing page then blocks saving it.
- **`/llms.txt`** is generated from the CMS (published content only; 404 while `NOINDEX`).
- **Search Console:** the field accepts the meta tag, its content value or the DNS form `google-site-verification=…`.
- **Phone links** must be international format (`tel:+44…`; `tel:+0…` can't connect). The "Phone number" link type and contact-card tokens mean numbers are typed once.
- **Accessibility:** card titles become `h2` when their section has no heading, so heading levels never skip. Several forms on one page each get their own accessible name. FAQs use native `<details>`.
- **Honesty rules:** never invent reviews, ratings, client names or results. Reviews show an empty state, and case studies are labelled illustrative.

## Security headers

- **Content security policy:** list every outside address the site and admin load from, read from the code (analytics, captcha, pixels, players, payments), in `next.config.ts` headers. Test it with a production build and every service switched on (consent given, a form touched for the captcha, the admin's live preview, an upload, checkout's card form), collecting `securitypolicyviolation` events: WWMT's first run caught Google Ads calling `ad.doubleclick.net`. Turnstile's frame sits in a shadow root, so count `page.frames()`, not `iframe` elements. `'unsafe-inline'` stays for scripts until pages get nonces. Admin-chosen services on new addresses (another Umami server) must be added, or browsers block them.
- **HSTS:** `max-age=63072000; includeSubDomains` once every subdomain is HTTPS or not a website (mail records are fine). Leave `preload` to the client's decision: the preload list is hard to leave.
- **Payload's admin cookie isn't `Secure` by default** (`auth.cookies.secure: false`). Set `cookies: { secure: process.env.NODE_ENV === 'production' }` on Users; browsers accept Secure cookies on `http://localhost`, so local production runs still log in.

## Spam, privacy and secrets

- Every form: hidden honeypot, 5 per IP per 10 minutes, then Turnstile or reCAPTCHA v3 (Site settings → Spam protection) verified on the server before saving (`src/core/spam`). The script loads on first focus. reCAPTCHA's badge is hidden and Google's required notice shown instead; Turnstile runs `interaction-only` and stays out of the layout until it asks for a tick.
- API keys (Resend key, SMTP password, Turnstile and reCAPTCHA secrets) live in the admin through `secretField`: encrypted with a key derived from `PAYLOAD_SECRET`, always masked, decrypted only by server code using `context: REVEAL_SECRETS`. **A different `PAYLOAD_SECRET` can't read them**, so after copying a database to another app, re-enter them.
- Email reads its key at send time; a missing or wrong key never loses an enquiry or application.
- **The honeypot field is named `website`** (`HONEYPOT`, `src/core/spam/honeypotField.ts`), so a real
  form field called `website` is read as a bot and the send is quietly "accepted" and dropped
  (shad.agency's booking form asks for a website, 2026-11-26). Give the real field another name
  (`website-address`) whenever a form asks for a web address.
- CVs live in `private/cvs` (outside `public/`), downloadable only by logged-in editors, deleted with their application, and removed automatically after the retention period.
- GA4, Google Ads, Meta and TikTok load only after consent (basic Consent Mode for Google); taking consent back clears their cookies and reloads. Nothing runs while `NOINDEX` is on unless Site settings → Analytics → Staging says so. Umami needs no consent.

- **Deleting a record that a required relationship points at fails inside the transaction** ("current transaction is aborted"): Payload's foreign keys are `ON DELETE SET NULL`, which a required (NOT NULL) column refuses. Delete or reassign the dependants in a `beforeDelete` hook (not `afterDelete`: by then the delete has failed), or refuse with an `APIError` saying what still uses it. Test by deleting the parent directly; a test whose clean-up deletes children first hides it (WWMT shop: products and their variants).
- **`afterChange` runs for draft saves too** on a collection with drafts: a hook that changes other records from `doc` (WWMT's variant sync) acts on unpublished changes. Check `doc._status` and whether a published version exists (`findByID` with `draft: false`) before touching live data.
- **Don't run Prettier across a whole site's `src`**: older generated and template files (migration JSON, `migrations/index.ts`, email code) aren't formatted, so it rewrites dozens of unrelated files. Format the files you changed.

## Deployment and tooling

- **Launch by swapping, not copying.** Dokploy's API can't restore a database, and copying needs root on the VPS. Make the staging app the live app instead: move the domains onto it, switch it to `main`, set `NEXT_PUBLIC_SERVER_URL`, `COMING_SOON` and `NOINDEX`, redirect the old staging address, then delete the old live app. Content, media and encrypted keys come with it. See `docs/deployment.md`.
- **A staging copy of live after launch: a refresh job, not a restore.** Without root or a restore API, copy with a Dokploy compose service on `dokploy-network` (auto deploy off, run by hand): `postgres:17-alpine` doing `pg_dump` from live through a read-only login (`CREATE ROLE ... LOGIN`, `GRANT pg_read_all_data`; made once by a one-off compose job holding live's password, then deleted) and `pg_restore` over staging, plus `alpine` copying live's media volume (mounted `:ro`, `external: true`) into staging's. Stop the staging app first, start it after: it applies its newer migrations on boot. Delete subscribers and form submissions from the copy; keep the admin users. WWMT: `deploy/refresh-staging2.compose.yml`, its `docs/deployment.md` → "Staging2".
- **Docker volume names are global on the server.** After a launch swap the live app keeps the volume it was given as staging (`<slug>-staging-media`), so a new staging app named the usual way would mount live's uploads. Give the new one a name no existing volume has (check `dockerVolume.getVolumes`), e.g. `<slug>-staging2-media`.
- **Saved keys on a copied database read as empty** (another `PAYLOAD_SECRET`). Email falls back to the environment's key; the spam check switches off, because its site key is readable and its secret isn't (half a pair). Set `EMAIL_OVERRIDE_TO` on any copy of live so it can't email real people.
- **Connect a new app to GitHub only after its database has content:** with auto deploy on, a push deploys it onto an empty database, where the first visitor can create the admin user.
- **Staging without a password:** clients want to open the link without logging in, and Shad wants to test without one. No basic auth on any site, WordPress included (decided 2026-11-06). Use noindex (`NOINDEX=true` on Payload) instead. On WordPress, basic auth also returns 401 to the site's own WP-Cron and Site Health calls.
- **Closing a staging environment without losing it** (shad.digital, 2026-11-26, the client's call): `application.stop` and `application.update` with `autoDeploy: false` (otherwise the next push to `staging` builds and starts it again), `postgres.stop`, and the backup switched off. Nothing deleted: volumes, backups and the refresh job stay. Reopen in reverse, then refresh from live before anyone looks.
- **Dokploy's `backup.update` refuses a partial body:** send every field of `backup.one`, with `serviceName` and `metadata` too even when they are null.
- **Proving a deploy is live:** fetch the page's stylesheet or script and search for something only the new code has, in its minified form (`:has(~main .hero)`, not `~ main`); a search for the source form finds nothing and looks like an old build.
- **Start a release branch from a fresh `origin/main`** (`git fetch` first: a stale `origin/main` made a cherry-pick conflict) and check the branch before the first edit (one fix was made on `staging` by mistake and moved across with `git stash`).
- **`gh pr view --json body` fails on repos with classic Projects too** (`projectCards`): read and write a pull request's body with `gh api repos/<org>/<repo>/pulls/<n>` (`--jq .body`; `-X PATCH -F body=@file`).
- **Test data for a local check comes through the REST API:** `pnpm payload run <script>` failed from outside the project ("Illegal constructor") and printed nothing from inside. Create a local test admin with `first-register`, log in, and post the content; delete the admin afterwards.
- **Playwright in a script outside the project:** `require('<project>/node_modules/@playwright/test')` by its full path.
- **Pre-launch preview:** while the coming soon page is up, anyone logged in to the admin sees the real site, with noindex. The proxy checks the `payload-token` cookie with the site's own `/api/users/me` (remembered 30 seconds) instead of trusting it: the first version only checked the cookie existed, so anyone could set one and see the site.
- **Coming soon leaks through the privacy policy:** leaving `/privacy` public so the sign-up's consent link works showed the policy page with the site's header and menu (WWMT, 2026-10-21). The core opens the policy as a popup over the coming soon page (`ComingSoonPolicy`: the policy page's rich text in a native `<dialog>`), and the proxy rewrites `site.privacyPolicyPath` to `/coming-soon?open=privacy`. Don't list the policy in `comingSoonPublicPaths`.
- **`unstable_cache` survives a rebuild:** Next keeps it in `.next/cache/fetch-cache`, and the keys didn't include the database, so a build pointed at another database (testing a second profile, a restored copy) served the first database's cached globals: another site's menu. The core's cached globals and redirects now include a hash of `DATABASE_URI` in their keys (`databaseKey` in `src/core/cache.ts`).
- **A local database recreated at the same address serves its old globals:** the cache key hashes `DATABASE_URI`, which hasn't changed, and a rebuild keeps `.next/cache/fetch-cache`, so the coming soon page showed old wording while the database and the API had the new (ET Roofing, 2026-11-06). Delete `.next/cache/fetch-cache` after dropping and recreating a local database.
- **Launch switch in the admin:** the Coming soon global's `show` (on unless switched off; `COMING_SOON=true` forces it on), so a client can launch or hide the site without a deploy. The proxy can't load Payload, so it reads the global from the site's own API (`http://127.0.0.1:$PORT`), remembers it for 5 seconds and stays hidden if the API can't be reached. Seeded sites (staging) switch it off.
- **Claude Code permissions:** the auto-mode classifier blocks SSH to the VPS, DNS changes, domain/certificate changes and some deploys, even after the user says yes in chat. Use `scripts/dokploy.py` (copy it to `~/.config/dokploy/`) and ask the user to allow `Bash(python3 /home/<user>/.config/dokploy/dokploy.py:*)`. Run it as a single plain command: pipes or `&&` stop the rule matching.
- **A lost admin login, with no SSH to the VPS (Mia Alma staging, 2026-11-17):** Dokploy can run a command in the app's container. `schedule.create` (`scheduleType: application`, the `applicationId`, `shellType: sh`, `enabled: false` so it never runs on a timer), then `schedule.runManually`, then `deployment.readLogs` with the run's `deploymentId` for the output, then `schedule.delete`. The image has `pg` (`/app/node_modules/.pnpm/pg@*/node_modules/pg`) and `DATABASE_URI`, so a Node script piped in (`echo <base64> | base64 -d | node -`, which survives any quoting) can, in one transaction, delete `two_factor` (its `user_id` is `ON DELETE SET NULL`, so deleting users leaves the records behind), `payload_preferences`, `payload_locked_documents` and `users` (sessions cascade), and insert the new admin with a hash made locally the way Payload makes it (`pbkdf2-sha256-v1:` + PBKDF2-SHA256, 600,000 rounds, 32 bytes, over a 32-byte hex salt; check it with `getPasswordHashParameters` first). Inserting in the same transaction means the open "create first user" page never appears. Keep the password in `~/.config/dokploy/<slug>-secrets.env`; the command holds only the hash, but `schedule.create` echoes it, so pass it as `{{NAME}}` from that file and remove the line afterwards. Take a manual backup first (`backup.manualBackupPostgres`).
- **WordPress on Dokploy with no shell (SME Architecture, 2026-11-06):** name the image's `CMD` script `apache2-<something>`: the official image's entrypoint only sets WordPress up for commands starting `apache2`, so the script runs after that setup and can `wp core install` before Apache starts, and the public installer is never served. `COPY --from=wordpress:cli-php8.3 /usr/local/bin/wp` adds WP-CLI. Never use WP-CLI's `--prompt=<arg>` for a password: it echoes the value to stdout, so into the deploy logs.
- **Database backups (2026-11-08):** every client database backs up daily to the Dokploy destination
  `db-backups` (Cloudflare R2, bucket `dbbackups`), keeping 14, staggered from 03:00 UTC: create it with
  `dokploy.py post backup.create` (`schedule`, `prefix`, `destinationId`, `database`, `databaseType`, the
  database's id, `keepLatestCount`, `backupType: database`). Dokploy stores each file at
  `<database service appName>/<prefix>/<timestamp>.sql.gz`, and the appName can mislead (WWMT's and 24k's
  live databases are called `...-staging-db-...` after the launch swap), so the prefix says
  `<client>/<environment>`. A manual run (`backup.manualBackupPostgres` or `...Mariadb`) reports `done` even
  when nothing uploads, so check the file arrived: `dokploy.py get backup.listBackupFiles
  destinationId=<id> search=<appName>/<prefix>/` (a folder path ending in `/`; an empty `search` is
  refused, and errors come back as an empty list).
- **Merging to `main`** works through `gh pr merge` once the user has asked for the release.
- **A wildcard certificate (`*.<domain>`) on Dokploy's Traefik** (shad.agency, 2026-11-26): only a
  DNS challenge can issue one, so Traefik needs the DNS host's API token and a second certificate
  resolver (`dnsChallenge.provider`, lego's name for the host: `hostinger`), plus a router of its own
  in Traefik's dynamic folder (`HostRegexp`, `tls.certResolver` and `domains` with the wildcard in
  `sans`), since Dokploy's domains don't do wildcards. shad.agency's `docs/deployment.md` →
  Wildcard certificate has the exact files. What cost time:
  - **The propagation check failed twice at Hostinger:** its nameservers took minutes to serve the
    new TXT record, and a public resolver that asked before it existed kept answering "no such
    record" (negative caching) until lego gave up. `propagation: { disableChecks: true,
    delayBeforeChecks: 600s }` waits 10 minutes, then lets Let's Encrypt read the nameservers itself:
    issued first time. Lego's own timeout failures happen before Let's Encrypt is asked, so they
    don't count towards its failed-validation limit
  - **Traefik doesn't retry a failed certificate** until its configuration changes or it restarts,
    and a reload in the middle of an attempt ends it with no retry
  - **Restarting Traefik:** `settings.writeTraefikEnv` recreates it only when the environment
    changed (and recreated it on Dokploy's current image, v3.6.1 to v3.6.25);
    `settings.reloadTraefik` recreates it every time. Either is a few seconds without any site on
    the VPS
  - **Reading Traefik's log without SSH:** Dokploy's `/docker-container-logs` websocket
    (`containerId`, `tail`, `runType=native`, the `x-api-key` header; Node's built-in `WebSocket`
    takes headers), written to a file and searched for `lego` and `ERR`; only the last part of a
    long log comes back, and most of it is debug noise
  - **Hostinger's API refuses Python's default user agent** (Cloudflare error 1010, "Access denied"):
    send a plain one of your own
- **`git push` hanging** to a new GitHub repo (nothing printed, no error): push over HTTP/1.1, `git -c http.version=HTTP/1.1 push -u origin main`. Don't stop it with `pkill -f <pattern>` from the same shell: the pattern matches that shell too.
- **`git push` refused with 403 "Write access to repository not granted"** while `gh` is signed in as an owner of the organisation, and `gh repo view` says "Could not resolve to a Repository" (Mr Wardrobes, 2026-11-11): `gh` holds a fine-grained token (`github_pat_…`), and one of those reaches only the repos of the one owner it was made for (the personal account or a single organisation), whatever the account's role. `gh api user/repos` listing only personal repos confirms it. Sign in with `gh auth login -h github.com -p https -w` (GitHub CLI's own app, which reaches personal and organisation repos together; click Grant beside the organisation if the page asks), then `gh auth setup-git`. On WSL the browser doesn't open: copy the code and open https://github.com/login/device by hand.
- **This machine's DNS:** lookups can take ~16 s. `curl -4` and Chromium's `--host-resolver-rules` avoid it, and the QA scripts resolve the address once.
- Use `fuser -k <port>/tcp` or the PID to stop a local server. `pkill -f`, or killing every process whose folder is the project, also kills the shell running the command.
- **One build at a time on this machine.** A Next production build takes about 2 GB on top of VS Code, so two at once (or a build beside a dev server) can run WSL out of memory and end the session. Long test runs go under a watchdog that stops them below about 1 GB free. A build straight after a long Playwright and test session ended the session on its own too (shad.digital post sections, 2026-12-02): run builds in the background under the same watchdog, after the dev server and browsers are stopped.
- **Next 16's dev server caches globals in `.next/dev/cache/fetch-cache` and in memory** (not `.next/cache`): a change made straight in the database (SQL, a script) to something read through `unstable_cache` (Site settings) doesn't show until the dev server is stopped and that folder cleared (shad.digital, 2026-12-02).
- Stopping a process by matching a name in its command line (`ps … | awk '/watchdog/'`) also matches the shell running that command when the name is in it: match the process name (`ps -eo pid,comm`) or use the PID.
- **Clean up after testing.** WSL has 8 GB and is slow to give memory back to Windows: stop every dev server, `next start`, Playwright browser and background command started for a test, stop the project's containers with `docker compose stop` (the data stays in its volume) and any throwaway ones such as Mailpit, then check `docker ps` and `ps -eo pid,rss,args --sort=-rss | head` are clear.
- `curl` needs `-g` for URLs with `[` `]` (Payload `where` queries).
- `gh pr edit` fails on repos with classic Projects; use `gh api -X PATCH repos/<org>/<repo>/pulls/<n>`.
- **Starting a site while the boilerplates repo has unfinished work** (Shira, 2026-11-15): copy the last commit, not the working folder (`git archive HEAD service | tar -x --strip-components=1 -C <site>`), then `node scripts/core.mjs sync <site>`. If the sync says core files "were edited there", the copy's manifest may only be stale: compare each file's `git hash-object` with the versions in `git log -- core/<file>`. When every one is a version of the core, `--force` loses nothing.
- **A repo on Shad's own GitHub account** (`therealshxd/<repo>`, not the organisation) deploys through Dokploy's second GitHub connection, `shad-digital-dokploy-v3`, which is installed on that account; `shad-digital-server` only sees the organisation's repos. `github.getGithubRepositories githubId=<id>` lists what a connection can reach. The first branch pushed becomes the repo's default: set it back with `gh repo edit --default-branch main`.
- **Branch protection needs a paid GitHub plan on a private repo** (Mr Wardrobes, 2026-11-10): the API answers 403 "Upgrade to GitHub Pro" for every shad-digital repo, so "`main` changes by pull request only" is a working rule, not something GitHub enforces.
- **An old WordPress site kept as a fallback on Dokploy (Mr Wardrobes, 2026-11-10):** a WP Vivid backup is plain zips (the database as `.sql`, plugins, themes, uploads, the rest of `wp-content`, core), so it restores without the plugin: core and `wp-config.php` from the `wordpress` image, plugins, themes and uploads unpacked into the volume, the dump piped into MariaDB. Leave out the old host's must-use plugins and cache drop-ins (WP Engine's only work there) and the old `wp-config.php`. The image's boot script (named `apache2-…`, as above) waits for a record the restore writes last, so the public installer is never served; rewrites the address whenever `WP_HOME` changes, in its plain and JSON-escaped forms (Elementor), keeping "the address it was last written for" base64-encoded, or the rewrite changes its own record part way and an interrupted one never finishes; and while dormant sets `DISABLE_WP_CRON`, `WP_HTTP_BLOCK_EXTERNAL` (with `WP_ACCESSIBLE_HOSTS` for what pages fetch as they're drawn, such as Trustindex's reviews) and `AUTOMATIC_UPDATER_DISABLED`, sends `X-Robots-Tag`, and switches the tracking plugins off, so test visits don't reach the client's Meta, Google and call tracking accounts. Going live is then two environment variables and a redeploy. Rehearse on a Docker network with `internal: true` and an nginx container as the only way in: the copy can't email customers or call anything while you test it. Check the copy for what the old host served by accident: Amelia keeps customers' booking attachments in `uploads/amelia/files`, open to anyone with the address (`Require all denied` in the image). mrwardrobes `fallback/`.
- Google's free PageSpeed API quota runs out; `pnpm qa:lighthouse` runs Lighthouse locally.
- **QA scripts can't start Chromium** (`libnspr4.so: cannot open shared object file`): this WSL
  machine lacks Chromium's system libraries. Once, with sudo: `sudo apt install libnss3 libnspr4
  libasound2t64`. Without sudo: `apt download libnss3 libnspr4 libasound2t64`, unpack each with
  `dpkg -x <deb> <folder>` and run the QA with `LD_LIBRARY_PATH=<folder>/usr/lib/x86_64-linux-gnu`.
- `pnpm qa:a11y` needs `axe-core` as a dev dependency of the site: `pnpm core:check` fails when a
  package the core's scripts use is missing (the list is in `scripts/core-check.mjs`).

## GitHub builds (HomeLyfe, 2026-12-18)

- **Why:** every site on the one VPS was built there from GitHub. A Next build takes 2 to 3 GB on top
  of everything running, so the server was sized for builds, and one build came just before every
  site on it restarted. On 18 December the sites used 7.5 GB of its 16 GB: the Payload sites 5.3 GB,
  with no memory limit (Node grows towards the whole server's memory: shad.agency and WWMT sat at
  1.2 GB, HomeLyfe's standalone build at 340 MB).
- **How:** `.github/workflows/deploy.yml` (core) builds the Dockerfile's `package` stage
  (`STANDALONE=true`: `.next/standalone` plus static files, `public/` and the seed's photos), starts
  it against an empty Postgres until `/next/health` answers, then uploads a zip of `app.tar.gz` and
  `deploy/server.Dockerfile` to Dokploy's `application.dropDeployment`. Dokploy only unpacks it, in
  seconds. A tar inside the zip because a zip loses pnpm's links. Merging into `main` deploys live;
  pushing `dev` deploys staging when `DOKPLOY_STAGING_APP_ID` is set (otherwise `dev` isn't built at
  all: the free plan's 2,000 minutes a month are shared by every private repository, and a build
  takes about 6).
- **Branches:** `dev` holds everything; `main` holds only what is deployed. `scripts/release.sh`
  (core) makes a release commit on top of `main` with `dev`'s tree minus `.release-exclude`, built in
  a separate index (the checkout is never touched), and opens a pull request. `main` is never merged
  from `dev`: a merge would bring the left-out files back. The release commit's `Released-from:`
  line says which `dev` commit it holds, for the next release's list of changes.
- **Same user as before:** `deploy/server.Dockerfile` runs as `nextjs` (uid 1001), as the old
  `runner` stage did, so a site's existing upload volumes stay writable when it moves over (a volume
  keeps its files' owners; only an empty one takes the image's).
- **Standalone traces only what is imported.** A file read from disk by a computed path isn't
  copied: the seed's photos are copied by hand in the `package` stage. Crawl a site's standalone
  build before its first GitHub deploy (fonts, images, emails, every page).
- **Memory limit per app:** Dokploy → app → Advanced → Resources, `memoryLimit` in bytes
  (`1073741824`); it applies at the next deploy. Node 20+ sizes its heap to the container's limit.
- **Reading memory without SSH:** Dokploy's Monitoring tab socket gives a container's
  `docker stats` with the API key: `wss://<dokploy>/listen-docker-stats-monitoring?appName=<appName>&appType=application`
  (header `x-api-key`; compose containers: their container name and `appType=docker-compose`). A
  `dokploy-server` schedule runs a command on the host but keeps none of its output (v0.30.10).
- **The key in GitHub** can do whatever its Dokploy account can. A member with "Access to API" and
  only the site's app limits it to that app; a key made on the owner login reaches every project
  (HomeLyfe uses one, by Shad's choice, removed at handover).
- **Old content migrations fail on an empty database.** GitHub's start-up check runs every migration on a
  fresh Postgres; a content migration that uses the Local API reads every block's table, including ones a
  later migration makes (24K's `legal_pages`: `relation "pages_blocks_faq" does not exist`). Live ran it
  long ago, so it's safe to change: return early when the table it updates is empty (raw SQL count).
- **Private folders:** `deploy/server.Dockerfile` hands all of `private/` to the app's user, so a site's own
  private volume (Mr Wardrobes' `private/consultation-photos`) works once the folder is in the site's
  package (its Dockerfile's `package` stage copies an empty one): an empty new volume takes its owner
  from the image, or it would belong to root.
- **Moving from an image that ran as another user** (HomeLyfe's first version ran as `node`, uid 1000):
  the volumes keep their old owner and uploads fail with EACCES. Hand each volume to uid 1001 once, from
  the server, right after the first release with the core's image.
- **A push to dev builds only with a staging app.** To check dev on a site without one, Actions → Build
  and deploy → Run workflow on dev builds and starts it without sending it. "Send dev to the live app"
  also sends it, only where the variable `ALLOW_DEV_ON_LIVE_APP` is `true` (HomeLyfe's preview before
  launch; never a client's live site).
- **18 December 2026, all moved in one afternoon** (one agent per site, no local builds, the lead merging
  live releases one at a time after a backup): the Payload sites went from 5.3 GB to 2.4 GB, each under
  its 1 GB limit (170 to 530 MB). WWMT's photos shrunk in the same release (originals 112 to 58 MB).
- **Moving a site over:** add the `package` stage and `output: standalone` (as the boilerplates'),
  sync the core, add `.release-exclude`, make `dev` from the working branch, set the secrets and
  variables, release to `main`. Then in Dokploy: back up the database, set the memory limit, switch
  Auto deploy off (the GitHub source stays until the first drop replaces it), merge the release and
  check the site. The app's volumes, domains and variables don't change.

## Shared code (the core)

| Problem | Cause | Handled by |
| --- | --- | --- |
| The same fix needed in every site, by hand | Each build started from a different template and drifted | One core, copied into every boilerplate and site by `node scripts/core.mjs sync` in shad-digital-boilerplates. `pnpm core:check` fails when a core file is edited in a site instead of in `core/` |
| Formatting one change rewrote dozens of files, a core file among them (`core:check` then fails) | `prettier --write src` formats everything, including `src/core/`, the migration snapshots and Payload's generated `src/migrations/index.ts` (shad.digital, 2026-11-05) | Format only the files you changed (`prettier --write <file> …`); if it happens, `git checkout` every file outside the change |
| A site with a module off failed `pnpm build` on a type error in a core file | Generated types only have a module's collection when the module is listed, so a cast from `findByID` to the module's own type no longer overlaps (newsletters, ET Roofing, 2026-11-06). The Docker build skips type-checking, so only a local build shows it | Cast through `unknown` in module code, and build the boilerplate with each module off after changing one |
| The list of form submissions showed a form's name and a date, never who it was from | The answers are rows of field and value, which a list can't show, sort or search | The core keeps who a submission is from on the submission (`sender`, `src/core/forms/sender.ts`): the name typed in, else the email address, filled in as it is saved. A site that syncs this needs a migration for the new column, and fills in past submissions in the same migration from their answers, by the rule `senderOf` uses (shad.digital's `admin_drafts_and_senders` has the SQL) |
| A global given drafts hid its content from the public API and showed live content as a draft | The new `_status` column starts every existing row as `draft` | The migration that adds drafts to a global (or a collection) sets what is there to `published`, and the seed publishes what it writes. Read access becomes "admins, or published"; pages read the newest version only in Next's draft mode (`payload.findGlobal({ draft })` with `draftMode()`), which the preview route switches on for admins |
| A shared link showed no picture until someone uploaded one in the admin | The sharing image lived only in Site settings | A site can name its own (`site.shareImage`, a 1200 by 630 file under /public): `defaultShareImage` in `src/core/seo/meta.ts` uses the upload, then the site's own, the way `site.email.logo` works for emails |
| A sync could replace a site's own `src/proxy.ts` or robots.txt | The core owns files at fixed paths | Sync refuses to replace a file the site wrote itself unless run with `--adopt` |
| A collection or global can't import the config (it is still loading) | Site settings imported a helper that imported `@payload-config` | Hooks and anything fields use live in files with no config imports (`src/core/hooks.ts`, `src/core/seo/verificationCode.ts`). Server helpers that read data (`src/core/cache.ts`) are only imported by pages and routes |
| A whole machine ran out of memory compiling one page | Tailwind v4 picks the files to scan using git, and the app's folder was git-ignored, so it walked `node_modules` | Both stylesheets say `@import 'tailwindcss' source('../../');`, so only `src/` is scanned whatever git ignores |

## Caching

| Problem | Cause | Handled by |
| --- | --- | --- |
| One stale page after a settings change (e.g. the wrong spam check offered) | `revalidateTag(tag, 'max')` serves the old copy once more | Globals and redirects expire with `{ expire: 0 }` (`src/core/hooks.ts`) |
| A cached global came back without its images | The cache key ignored the depth, so a depth 0 copy was served where depth 1 was asked for | `getCachedGlobal` keys on the slug, the global's fields and the depth (`src/core/cache.ts`) |
| After seeding from the admin, the sitemap and llms.txt still said "coming soon" | The seed saved globals with `disableRevalidate`, which skips `revalidateGlobal`, so the cached copies outlived the seed | Seeds save globals without that context; `revalidateGlobal` (`src/core/hooks.ts`) ignores the error `revalidateTag` throws outside Next (a seed run with `payload run`) |
| A site's logo broke on about every other reseed | "Seeds save globals without that context" isn't enough: `context: { disableRevalidate: true }` on any earlier call stays on the seed's shared `req` (Payload merges it into `req.context`), so globals saved later skip `revalidateGlobal` and keep pointing at images the seed removed (ET Roofing) | `clearCachedGlobals()` (`src/core/hooks.ts`), called by a seed once its content is saved |
| Applications were throttled only after the CV was read | The spam checks ran after the multipart body was parsed | `/next/apply` runs its own rate limit first, before `request.formData()`, in a bucket of its own |
| With S3 storage the seed's images were missing (only the first upload reached the bucket, without its resized copies) | The S3 plugin keeps the file being uploaded on the request and in its `context`, and the seed passed one request and one `context` object to every upload | Each seed upload gets its own request and a fresh context: `req: await uploadReq(payload)`, `context: { ...ctx }` (`src/core/seedUpload.ts`). Uploads through the admin were never affected |
| With S3 storage every image was broken | File addresses already carry `?prefix=media`, and the cache tag was added with a second `?`, so Payload looked for the prefix `media?2026…` | `mediaUrl` (and each site's `getMediaUrl`) joins the tag with `&` when the address has a query |
| A module's code broke the build of a site without the module | The generated types only have a module's collections, blocks and fields when the site lists it | Core module code uses its own types (`src/core/careers/types.ts`, `src/core/galleries/types.ts`) and `'jobs' as CollectionSlug`; site code outside a module reads its fields loosely (music's event page reads `gallery` that way) |
| Docker Hub's MinIO image is gone | MinIO stopped publishing it | Test S3 storage against Garage (`dxflrs/garage`), as on the VPS: one node, `garage layout assign`, `bucket create`, `key create`, `bucket allow` |
| A service site with no modules wouldn't start (`migrate:create`, the seed and the server all failed) | Its link field still offered jobs as a document to link to, and Payload refuses a relationship to a collection that doesn't exist | Anything outside a module that points at its collections is conditional: `...(hasModule('careers') ? ['jobs'] : [])` (service `src/fields/link.ts`). Check a boilerplate with `--modules none` as well as with every module |
| A site with `modules: []` failed its build's type check | An empty list's entries are typed `never` | Read the list through `siteModules` (`src/core/modules.ts`), typed as module names |
| A site with no modules failed the type check in five core files: "`SiteSetting` has no properties in common with `{ features?: unknown }`" | With no modules there is no Features tab, so the generated settings type has no `features`, and TypeScript refuses to pass a type to an all-optional one it shares nothing with (Shira, 2026-11-15) | `isModuleOn` takes any object and reads `features` through a cast. Check the boilerplate with `--modules none` after adding a module |
| A gallery's "All galleries" link went to a 404 on a new service site | Switching galleries on at setup made gallery pages but no `/gallery` page for them to link back to | A seed makes each module's index page when the site has the module (Gallery page, Careers page) with an example record; sites that add a module later follow the playbook |
| A seeded gallery was refused: "Slug" invalid | Payload's `slugField` fills itself from the title in the admin only | A seed sets `slug` itself |
| A redirect to a news post or gallery went to a 404 | The template built the target as `/<collection>/<slug>` | `PayloadRedirects` (`src/core/redirects.tsx`) takes the path from `src/core.content.ts` |
| Admin redirects answered 307 (temporary), so search engines kept the old address | `redirect()` from a server component is temporary | `PayloadRedirects` uses `permanentRedirect()` (308), and matches a redirect stored with or without the trailing slash (Mia Alma Phase 4) |
| A redirect made by a script (`payload run`) didn't work on the running dev server | The script's `revalidateTag` clears its own process's cache, not the server's | Expected: restart the dev server to test it. Redirects saved by the server itself (the admin, a hook in a request) clear its cache straight away (shad.digital campaigns, 2026-11-03) |

## Admin two-factor (B7)

- **Hold a log-in until its code, don't check two-factor in every rule.** Payload makes a session at the password; an `afterLogin` hook (it also runs after a password reset, which logs in) takes the session straight off the user and keeps it in a hidden record. Payload's JWT check needs the session on the user, so the log-in is logged out everywhere (admin pages, REST, GraphQL, `payload.auth()`, `/api/users/me`, the site's routes) until the code puts it back. Jobs Surrey's approach (a flag every access rule checks) let a password alone turn two-factor off or swap the app through its own endpoints, and misses any rule left at Payload's default.
- **Payload's login puts the user on `req` before `afterLogin` runs**, and a GraphQL request shares one `req` across all its fields (`isolateObjectProperty` only keeps `transactionID` apart): a log-in followed by other mutations in the same request runs them as that user. A hook that holds the log-in must also set `req.user = null`; and Shad Digital sites switch GraphQL off (`graphQL: { disable: true }`), since nothing uses it.
- **Payload's default access for a rule left unset is "anyone logged in"** (`Boolean(user)`): `adminAccessByDefault()` (last in `corePlugins()`) makes every unset rule admins only.
- **Payload 3.91's admin log-in form posts to `/api/users/login`** (earlier 3.x used a server action calling `payload.login()`). Password verification isn't exported; use a second-factor code to confirm changes rather than asking for the password again (which would mean `payload.login()` and a throwaway session).
- **Custom admin views are public**: `RootPage` skips its log-in redirect for any `admin.components.views` path, and a new one renders with no template. Check who's there in the view, and wrap it in `MinimalTemplate` (from `@payloadcms/next/templates`, `Logo` from `@payloadcms/next/rsc`) to look like the log-in page.
- **A `ui` field sits inside the document's `<form>`**: a `<form>` of its own nests, and its submit also saves the document. Use buttons and Enter on the input instead (`src/core/two-factor/Panel.tsx`).
- **`payload.sendEmail` resolves `{ skipped: true }`** when the site has no email sending set up, and the adapter logs the subject: check it before saying a code was sent, and keep codes out of subjects.
- **Copying a database to a server with another `PAYLOAD_SECRET`** (the staging refresh) makes its two-factor records unreadable (the app keys are encrypted, the codes hashed with it): the refresh clears `two_factor`, and admins set it up again there.
- **`findGlobal({ context, req })` puts `context` on the caller's `req`** for the rest of the request: reading with `REVEAL_SECRETS` that way would leave every later read in the request revealing secrets. Read secrets without the caller's `req`.
- **Payload runs plugins by `order`** (lower first, list position otherwise): a plugin that must see every collection (`adminAccessByDefault`) sets a high `order`.
- **Codes must reach the admin**: with `EMAIL_OVERRIDE_TO` (staging) every email goes to one inbox, so email codes and the emailed first-set-up check are off there. And a broken mail setup mustn't lock admins out: when the email fails to send, a first set-up carries on with the app on the password alone.
- **Don't require two-factor before launch** (Mia Alma, 2026-11-11; Shad, 2026-11-17: every site): during a build several people share the admin (`hello@shad.digital`), and a required code ties that account to one person's phone, so it can't change hands. "Every admin must use it" is off by default and stays off on every site until it goes live; switching it on is a launch task. An admin who set up an app on their own is still asked for its code with it off: that's how a shared build admin gets locked out when the phone or machine isn't to hand (Mia Alma staging, 2026-11-17), so don't set it up on a shared build admin either. Passkeys, with each admin choosing a passkey or two-factor and only one required, are planned (PLAN.md → Later: passkeys).
- **Admins stay logged in for 7 days** (Shad, 2026-12-03): Payload's default `tokenExpiration` is 2 hours (7200 seconds), which logged admins out while they worked in other tabs. The two-factor plugin sets 7 days on the admins' collection (`ADMIN_LOGIN_SECONDS`, `src/core/two-factor/plugin.ts`); the JWT, its cookie and its session all follow it. A log-in held for its code still lapses after 15 minutes, and log-out ends the session at once. A site that needs shorter sets `auth.tokenExpiration` on its own Users collection.
- **Local test admins**: with two-factor required, `first-register` gives a log-in held for set-up. Switch it off first on the local database (`UPDATE site_settings SET two_factor_required = false`), or set it up through `/api/users/two-factor/…` with `otpauth` making the codes.
- **App codes from `otpauth`**: `validate({ token, timestamp, window: 1 })` returns the step offset; save the step and refuse it (and older ones) next time, or a code seen over someone's shoulder works again within its 90 seconds. Tell "just used" apart from "wrong" so it isn't counted towards the lock.
- **`next dev` writes Next's agent rules into CLAUDE.md** when the project has no `AGENTS.md` (a site from Payload's template has one): restore CLAUDE.md before committing, or keep an `AGENTS.md`.

## Customer accounts (WWMT S4)

- **A second kind of log-in beside Payload's: Better Auth on its own**, never as Payload's auth (that would replace the admin log-in). First make every admin rule check for a Users log-in (`isAdmin(user)`: `user.collection === 'users'`), not "anyone logged in", so no other log-in can ever count as an admin.
- **Better Auth's tables through Payload's migrations**: define them with `@payloadcms/db-postgres/drizzle/pg-core` and add them in `postgresAdapter({ beforeSchemaInit })`, so `migrate:create` writes them and the snapshot knows them. Better Auth's Drizzle adapter uses the same table objects on `payload.db.drizzle`, made lazily once Payload is up. Never run Better Auth's own migrate tool.
- **Don't mount Better Auth's web routes** if the forms are server actions: call `auth.api.*` from the actions (with the `nextCookies()` plugin) and point the email links at the site's own pages using the `token` Better Auth hands the email callbacks. Then only the site's own spam checks and rate limits apply (Better Auth's limiter only covers its routes).
- **An email link alone must not confirm an account** that then inherits records by email (guest orders): someone can sign up with another person's email, or change their own account's email to it, and wait for that person to tap the link. Make the confirm page ask for the account's password (`auth.$context` → `internalAdapter.findCredentialAccount` + `password.verify`), then call `verifyEmail`. Opening the page changes nothing, so mail scanners can't confirm anything either.
- **Records keyed by email (guest orders) must not edit an account's saved details**: a guest checkout can type anyone's email. Only orders placed logged in (a flag the server writes) update saved addresses.
- **`?next=` after log-in**: allow one leading slash and no backslashes, whitespace or control characters; browsers drop tabs and newlines, so `/\t/evil.example` becomes `//evil.example`.
- **Placeholders in admin wording**: `text.replace('{email}', value)` treats `$&` and `$'` in the value as patterns and replaces only the first match. Use a function replacer (`fillText`).

## Email

| Problem | Cause | Handled by |
| --- | --- | --- |
| Emails off brand in Outlook's dark mode | Mail apps re-colour emails | Every colour locked three ways in `src/core/email/template.ts`: dark mode CSS repeating the colours, Outlook.com's `data-ogsc`/`data-ogsb` rules, and each background also as `bgcolor` and a same-colour gradient. Each rule set in its own `<style>` (Gmail drops a whole block over one rule). Buttons are tables; dividers are 1px rows, never coloured borders |
| A form email went nowhere, or to the form builder's fallback | The form builder only takes one fixed fallback address | Notifications leave "Email to" empty; `brandFormEmails` swaps in the addresses under Email → Sending (or `NOTIFY_EMAIL`) |
| `beforeEmail` typed wrongly | The form builder types it with `beforeChange` arguments but calls it from `afterChange` with the saved `doc` | Cast in `src/core/email/formEmails.ts` |
| No way to see emails locally | No delivery set up | `EMAIL_PREVIEW_DIR=<folder>` writes each email as an .html file; or SMTP to Mailpit |
| A form email went to a stranger, or garbled | The form builder HTML-escapes every answer, in addresses and subjects too: `o'brien@example.com` goes out as `o&#39;brien@example.com`, and over SMTP the ";" splits it, so it reached `brien@example.com` (ET Roofing). On Resend the same garbled address is what's handed over (24K) | `brandFormEmails` puts plain addresses and the subject back. Only a part that is a plain address is decoded, so a name in a template like `{{name}} <{{email}}>` stays escaped and a visitor can't write address syntax. The body stays escaped |
| `john,smith@gmail.com` reached `smith@gmail.com`, and `john@gmail.com.` passed the form, then lost its emails or failed an application at save | The email check was looser than mail software and than Payload's email field | `EMAIL` (`src/core/forms/fields.ts`) is Payload's own rule, with a test that they agree |
| The visitor is told it worked, but nobody was emailed | If the provider refuses an address, the form builder only logs it: the enquiry is saved and both emails fail, because the notification carries the same address as its reply-to. The only trace is `Error while sending email to address` in the server log (24K, with a simulated 422) | Refuse bad addresses before saving. On a site where the form might have this problem, search the logs for that line |
| A "$&" in an answer garbled the notification | `String.replace` reads `$` patterns in a replacement string | Pass the replacement as a function |

## Google Calendar bookings (shad.digital, 2026-10-30)

- **Google's appointment schedules (booking pages) have no API**: a site can embed one in a frame
  (the full `calendar.google.com/calendar/appointments/schedules/…` address with `?gv=true`; the
  `calendar.app.google` short link won't frame) but can't fill it in, style it or learn that a
  booking was made. To book on the site, read free/busy and add events with the Calendar API.
- **Connect a calendar by signing in (OAuth), not a service account**: an admin clicks "Connect",
  signs in with Google, and the site keeps the refresh token (a `secretField`). Make the OAuth
  client an **Internal** app in the client's Google Workspace: no Google review for the calendar
  scopes, and refresh tokens don't expire after 7 days (an External app in testing's do). Ask for
  `calendar.events` and `calendar.freebusy` (`calendar.events` doesn't cover `freeBusy.query`) plus
  `openid email` for the account's address, with `access_type=offline&prompt=consent` so a refresh
  token comes back every time; refuse a sign-in where a calendar permission was unticked (granular
  consent). Register a redirect URI per address the site runs on (live, staging, localhost). Check
  a random state kept in a `SameSite=Lax` cookie on the callback. The service account route needs
  domain-wide delegation in the Workspace admin, which clients find harder. Errors to explain to
  admins: `invalid_grant` (the sign-in removed, or unused for six months: connect again),
  `invalid_client` (client ID or secret wrong), `accessNotConfigured` (the API off in the project).
  No `googleapis` package needed: the token and Calendar calls are plain `fetch`.
- **Testing an OAuth sign-in with Playwright**: `page.route` doesn't see a request that came from a
  redirect (the jump to accounts.google.com), so intercept the site's own connect route with
  `route.fetch({ maxRedirects: 0 })`, keep its headers (the state cookie) and answer with a page
  that goes on to the callback as Google would.
- **Anything with an outside effect goes after the spam checks**: `sendForm`'s `beforeSave` (B14)
  runs once the answers and spam checks pass, so a bot never creates a calendar event.
- **Testing against a stand-in for an outside API**: a preload module that answers its addresses
  through `globalThis.fetch` works with `next start` (Next wraps the patched fetch), but run
  `node_modules/.bin/next start` directly: the package script sets `NODE_OPTIONS` itself
  (`cross-env`), dropping `--import`. A `secretField` value written straight into the database
  unencrypted is dropped on the next save; set secrets through Payload.

## Webhooks and the Notion API (shad.digital CRM, 2026-10-30)

- **Read the workspace as it is now before building on it** (shad.digital, 2026-11-26): the
  receiver was built for a Clients and Enquiries CRM, and the workspace then became Sales HQ
  (Deals, Companies, Contacts, Activities) with Agency HQ's Clients for won work only. An n8n job
  makes a Drive folder for every new Clients row, so writing each lead there would make a folder
  per lead in a database everyone can see. Fetch each database's schema and the HQ's own "how we
  sell" page first.

- **Sending a webhook reliably:** save the event in an outbox in the same transaction as the record
  it describes (a Form submission hook given the event through `sendForm`'s `context`, B15), then
  send from a job.
  - Sign each try afresh: HMAC-SHA256 of `<timestamp>.<raw body>`.
  - Count only a 2xx as delivered, and don't follow redirects.
  - Claim rows with `FOR UPDATE SKIP LOCKED`, so two containers overlapping in a deploy can't both
    send.
  - A server should send only the events it made: a staging copy of live's database carries live's
    outbox.
- **Receiving one:**
  - Verify the signature over the timestamp header's exact text and the raw body, before parsing
    anything.
  - Store the event (unique on environment plus event id, with the body's hash) before answering
    2xx. The same id with a different body is a `409`.
  - Process from a job. Serialise per record with a lease table (`INSERT … ON CONFLICT DO UPDATE …
    WHERE lease_until < now() RETURNING`) rather than advisory locks, which belong to one pooled
    connection.
- **Notion API** (`Notion-Version: 2026-03-11`, plain fetch):
  - **Endpoints:** databases are queried through their data sources,
    `POST /v1/data_sources/{id}/query`. Pages are created with
    `parent: { type: "data_source_id", data_source_id }`. The 2025-09-03 guide's `PATCH` for query
    is wrong: it's `POST`.
  - **Trash:** `archived` is now `in_trash`.
  - **Values:** no empty strings, so clear with `null`, or `[]` for text and relations. A date
    keeps an ISO offset; don't send `time_zone` with one.
  - **Limits:** a text item holds 2,000 characters and a property 100 items, so long JSON goes in
    pieces. Queries run at about 3 a second.
  - **Errors:** 429 and 529 carry `Retry-After`. A create that times out, or answers 5xx, may have
    been saved, and a 503 can carry `additional_data.committed_resource_id`. Look the page up by
    its key before creating again. A query then create isn't atomic, so hold a lock around it.
- **Never overwrite a person's edits in an outside system:** keep what the site last wrote to each
  property, with the time of the event it came from. Write only where the property is empty, or
  still holds that value and the event is newer. A null never clears.

## Analytics

| Problem | Cause | Handled by |
| --- | --- | --- |
| No events reached any analytics tool | The Umami script tag had `id="umami"`, and an element id becomes a global of the same name, hiding `window.umami`; the error stopped every tool after it | The script's id is `umami-script`, and `track()` calls each tool separately so one failure can't stop the others (`src/core/analytics`) |
| Everyone asked for consent again, or never | The stored answer didn't know which trackers it covered | The answer stores a version (the trackers that were on); a different set asks again |
| A local test sent calls to the real Umami server | `qa:crawl` and `qa:a11y` use a real browser, so a made-up analytics ID left on in a local build calls the real service (Umami refused them with a 400, ET Roofing) | Switch analytics off locally before running them, and test tracking with stubbed scripts |
| Leads couldn't be traced to the campaign that brought them | Campaign tags (UTMs, click IDs) only live in the landing page's address | `src/core/attribution` saves them with every form and sign-up. Keeping them for the visit is storage on the visitor's device, which UK law (PECR) treats like a cookie, so it waits for statistics or marketing consent; without it only the page the form is on counts (shad.digital, B12) |
| The cookie banner was a phone's largest paint, late | Its answer lived only in localStorage, so the server couldn't know whether to show it, and it appeared after hydration | The answer is mirrored in a `cookie-consent` cookie (about six months) and `<Analytics stored={await storedConsent()} />` sends the banner with the page. An answer saved before gets its cookie on the next visit (it may flash once) |
| The banner never showed locally | `.env` has `NOINDEX=true`, so analytics (and the banner) are off unless "Run analytics on staging too" is on | To test it: in the local database switch that on with a GA4 ID, clear `.next/cache/fetch-cache`, restart; put both back afterwards |
| A cookie policy written from memory | It has to say what the site really sets | Look in a fresh Playwright browser on live with the analytics hosts blocked (so it isn't counted): `context.cookies()`, localStorage and sessionStorage before answering, after Reject and after Accept. The page's consent `version` names the trackers that are on |

## Mailing list

- Sign-ups and "Notify me" come from the browser, so the server action trusts nothing it is sent: the source must be one of `site.mailingList.sources`, and an attached item must be a published item in `site.mailingList.attach.collection` (`src/core/mailing-list/actions.ts`).
- The unsubscribe link is signed with `PAYLOAD_SECRET`; opening it changes nothing (mail scanners open links), only the button does.
- Data migrations on an already-seeded site check with plain SQL that the site is seeded, and write in plain SQL too: the local API reads with the latest schema and fails on any database that is migrations behind (Migrations above).

## Maps and addresses (WWMT Phase M)

- **Address suggestions through the site's own server**, not Google's browser widget: the Places API (New) key stays encrypted on the server (`secretField`), checkout loads no Google script (no cookies, no security header changes), and the endpoint can refuse other sites, rate limit and check the feature switch. One random session id per address looked up, sent with every suggestion request and the pick, makes Google bill it as one session. Google requires the "Google Maps" text with the suggestions, unchanged (`translate="no"`): the one visible word that isn't editable
- **Maps Embed API** needs only a referrer-limited key in the page and is free; the iframe comes from `www.google.com`, already allowed in most sites' `frame-src`. A feature switched off must hide maps entirely, not fall back to a link, or turning nothing on still changes the live site
- **libphonenumber-js:** its default (min) data only checks length, so a UK number written nationally on an order to Ireland reads as a possible Irish number. Check on the server with the `max` data: valid in the delivery country or the UK, the mobile reading first when both are valid, else possible for the delivery country (digit rules lag behind new numbers). Keep it out of the browser bundle; a light "looks like a phone number" check there is enough. Don't test with Ofcom's drama numbers (07700 900xxx): the max data rightly calls them not real

## Newsletters and Resend (WWMT Phase N)

- **Resend renamed audiences to segments** (contacts belong to the account; a contact can be in several segments). Broadcasts go to a segment, with `{{{contact.first_name|fallback}}}` and `{{{RESEND_UNSUBSCRIBE_URL}}}` in the HTML. Those triple-brace tags go in unescaped: clean names (no `< > { } " '`) before they reach Resend. Contacts, segments and broadcasts need a "Full access" key; a "Sending access" key gets 401
- **An unsubscribe in Resend is account-wide**, and staging shares the account with live: a `-staging` segment alone doesn't protect real people. Staging must only touch contacts on its test domain (`EMAIL_OVERRIDE_TO`'s), and refuse a broadcast while anyone else is in its segment; broadcasts ignore any email override
- **Never send `unsubscribed: false`** for an ordinary update or import: Resend may know of an unsubscribe the site hasn't heard of yet (a mail app's one-click link, a missed webhook). Imports go as two contact import files: subscribed people without an "unsubscribed" column, unsubscribed people with one. Only a fresh sign-up (new consent) subscribes again
- **Bulk changes go as one contact import** (`POST /contacts/imports`, multipart CSV, a column map and the segment), not one call per person (rate limit: 10 a second by default)
- **Sending exactly once:** claim the newsletter before any `await` (an in-process set; one server), read its status again once claimed, save the broadcast id before asking Resend to send, and after an error ask Resend for the broadcast's status: still `draft` means delete it and try again later; anything else means it went
- **Svix webhook signatures** need no package: HMAC-SHA256 of `id.timestamp.rawBody` with the base64 secret after `whsec_`, compared in constant time against each `v1,` entry, within five minutes. Read the body with `request.text()` before parsing
- **Background work from a hook** (copying a change to Resend): catch every error, and wait for the save to commit before acting (a sign-up inside an order that's rolled back), checking the record still exists
- **A field `beforeDuplicate` hook on a group** that returns null breaks Payload's duplicate (it walks into the group's fields): reset each field inside instead, and an array to `[]`
- **Email open and click tracking** uses a pixel and rewritten links: the ICO treats tracking pixels like cookies, so it needs consent and the privacy policy must say so before it's switched on

## Security headers (B11)

- **The content security policy blocks anything it doesn't list, silently on the page:** an embed only shows a blank frame and a console message ("Framing … violates the following Content Security Policy directive"). The core's policy (`src/core/security.ts`) lists the core's own services; each embed a site adds needs its address in its `src/security.config.ts` (`frames`) (music's players; service's OpenStreetMap coverage map, which the first B11 check caught). After adding an embed, run `qa:crawl` against a production build: it reports console errors, and a policy violation is one
- **Umami's script address is chosen in the admin but allowed in the code:** Site settings → Analytics refuses an address the policy doesn't list, so a typo or a new server can't quietly stop the stats; a site with another Umami server adds it to `src/security.config.ts → umami`, which the headers and the check both read

## Elementor Pro builds in code (SMEA, 2026-11-08)

Elementor documents written as JSON through a small REST tool, checked against the real control names. Each
of these failed silently: the page rendered, just wrong.
- **Theme widgets need their dynamic tag spelled out.** `theme-post-title`, `theme-post-featured-image` and
  `theme-post-excerpt` only look dynamic because the editor fills in `__dynamic__` when you drag one in. In
  JSON, set it (`[elementor-tag id="…" name="post-title" settings="%7B%7D"]`), or every card shows the placeholder.
  The excerpt tag needs `apply_to_post_content: yes` unless posts have hand-written excerpts.
- **A global font wins over custom typography fields** on the same widget, so a variant needs its own global.
- **Nested Accordion:** its typography selector is `:where()`, so the kit's `h3` rule beats it when the title tag
  is a heading. Colours are `normal_title_color` and so on, built in a loop.
- **Flex:** rows wrap on phones by default (`flex_wrap_mobile: nowrap` to stop it). `_flex_size: grow` also sets
  shrink to 0, so text beside a fixed icon overflows: use `shrink`. Fixed-size items need `_flex_size: none`, or an
  empty container collapses to nothing.
- **Forms:** the required mark's colour only applies if `mark_required` is exactly `yes`. `email_reply_to` takes
  the field ID, not a shortcode. DOM ids are `form-field-<custom_id>`, so two forms on a page need different
  custom IDs or the labels point at the wrong form.
- **Custom attributes** are `_attributes`. **`save_conditions()`** wants each condition as an array of parts and
  returns false for an unchanged value, so compare what was stored instead.
- **Adding the Laptop breakpoint** stops `sticky_on: ['desktop']` and `hide_desktop` applying below it: add `laptop`
  to both.
- **Kit export needs full media URLs** on the site itself: site-relative ones are dropped from the zip.
- **Keep the validator strict.** A loose prefix allowance let wrong accordion colour names through, and an
  allow-listed `custom_attributes` hid the real name. Allow exact names only.
- **Pro widgets need a keyboard check.** The Menu's dropdown items can't be reached by Tab on computers
  (SmartMenus has no keyboard add-on here; call `itemActivate` on focus), and the lightbox doesn't move focus in.
- **Video play buttons** are named from the poster's `alt` in the widget's own setting ("Play Video about …");
  `play_icon_title` is only a panel heading. The default white icon vanishes on pale posters: set `play_icon_color`.
- **Checking the editor without a login:** application passwords can't sign in to wp-admin. A script can make a
  temporary Editor-role account through the REST API (random password, never printed, deleted in `finally`), open
  `post.php?post=ID&action=elementor`, then check `elementor.getContainer(id)` for every element and run
  `document/elements/select` for one widget of each type. SMEA: `scripts/check-editor.mjs`.
  Wait about a second between widgets, or WordPress's TinyMCE init throws on a text editor panel you've already left.
  Playwright quotes `fill()` values in its errors, and its signal handlers exit before your cleanup runs: catch the
  sign-in errors, launch with `handleSIGINT: false, handleSIGTERM: false`, and delete leftovers at the next start.
- **Testing hover:** SmartMenus ignores mouse moves over 4 px, so a Playwright `mouse.move` in big steps looks
  like a broken menu. Work the steps out from the distance (2 px a step): 25 steps over 104 px is 4.2 px and the
  dropdown never opens. Gallery images also load late: wait about 3 seconds in view before a screenshot.
- **Cache-busting a WordPress page in a test:** never `?s=`. It's WordPress's search, so `/about/?s=123` quietly serves
  the search results page, with no error. Use a name WordPress doesn't reserve, such as `?nocache=`; `p`, `m`,
  `page_id`, `name`, `cat` and `author` are public query vars too. (SMEA, 10 Nov 2026)
- **Cards in a Loop Grid:** `equal_height` sets `grid-auto-rows: 1fr`, so every row is as tall as the tallest: one
  row of photo cards makes the text-only rows huge. Use `height: 100%` on the item's container instead. A Nested
  Accordion's ids repeat in every card unless `element_css_id` is dynamic (the `post-id` tag with a `before`). A
  whole-card link needs static ancestors, as `.elementor-widget` and `.e-con` are `position: relative`, and
  `z-index: 1` on the stretched `::after`, or clicks on the text and buttons do nothing. Test by clicking every
  part of the card, not just the image. Post-info items and the `post-terms` tag need `link: ''` or each adds a link.
- **Records that aren't pages (team members, say):** Loop Grid only offers public post types, so use `public: true`
  with `publicly_queryable: false`, `rewrite: false` and `exclude_from_search: true`, then take it out of Yoast
  (`wpseo_accessible_post_types`, `wpseo_sitemap_exclude_post_type`). Being public still shows a permalink under the
  title (`get_sample_permalink_html`). `.e-loop-item` carries `post_class()`, which is how CSS can react to a record
  having no content: `:has()` can't nest, and Elementor's whitespace defeats `:empty`.
- **Don't give people a meta box in the block editor if they have to use it.** A `side` box vanishes as soon as a
  paragraph is selected (the sidebar flips to the Block tab) and a `normal` box sits in a collapsed "Meta boxes"
  bar. For a record with a few fields, turn the block editor off for that type (`use_block_editor_for_post_type`)
  and lay the form out with `do_meta_boxes()` in `edit_form_after_title`. A field named `excerpt` saves as the
  excerpt with no code, but print it from `get_post_field( 'post_excerpt', $id, 'raw' )`: the edit screen's `$post`
  is already escaped, so `esc_textarea( $post->post_excerpt )` adds `&#039;` to an apostrophe on every save. New
  records default to order 0, above everyone else: set it on `wp_insert_post_data` while the status is `auto-draft`.
  Only an Editor walking through the real screen found these; the REST tests all passed.
- **Pro's Loop Grid source list goes by `show_in_nav_menus`, not `public`.** With it false the page still renders from
  the saved setting, so nothing looks wrong until someone opens the editor and Source has no matching option. Add
  the type on `elementor_pro/utils/get_public_post_types`. Pro's Post Content widget prints each post once per
  request, so a second Loop Grid of the same posts on a page gets empty bios.
- **Never unregister a widget to switch it off.** Elementor's `save_elements` skips any element it can't create
  (`Document::get_elements_raw_data`), so a page saved while the widget is unregistered loses it for good. Keep it
  registered, return false from `show_in_panel()` and from `elementor/frontend/widget/should_render` (containers:
  `elementor/frontend/container/should_render`), and let the editor still show it. Clear Elementor's cache
  (`files_manager->clear_cache()`) when the switch changes, or its element cache keeps printing it. Boost Essentials
  1.1.0 still has this problem; Shad Essentials 1.0.0 has the fix. To find a container again, give it a class:
  containers use `css_classes`, widgets `_css_classes`.
- **Read Elementor's source before writing a custom widget, and only add what's truly missing.** SMEA's hero began as a
  700-line widget because Elementor's background video has no pause button. Every other part of it was standard: a
  container with a background and overlay, a Heading, a Text Editor and Buttons. It ended as those widgets and about 70
  lines of script, looking the same to within 2 px from 375 to 1920 px. Shad's rule since: code only where Elementor
  really can't do something. Custom tags went the same way: a tag takes **Before** text (`post-title` with
  `before: 'Read more about '`), and Post Terms has no exclude option, so a category used as a marker ("Home") belongs
  in a tag instead.
- **A video background needs three things from you.** Elementor draws its overlay twice, on `.e-con::before` and on the
  video container's `::before`. The video hides the first, so anyone seeing the fallback image gets both, far too dark:
  `.e-con:has(> .elementor-background-video-container, > .e-con-inner > .elementor-background-video-container)::before
  { content: none }`. For "reduce motion", a deferred script runs before Elementor starts, so deleting
  `background_video_link` from the container's `data-settings` means the video never loads. A Button widget with no link
  prints `<a role="button">` with no `href`, which Tab skips: swap it for a real `<button>` with the same classes.
  `background_video_link` is plain text, so a relative URL keeps working on every host; a media control's URL has to be
  absolute for the kit export. (Atomic's Background Video element has play and pause; the classic one doesn't.)
- **Background images take a size, per device.** `background_image_mobile: { id, url, size: 'medium_large' }` is the
  editor's Image Resolution, and needs no code (`Control_Media::get_style_value`). Without it a phone downloads the
  full file: 681 KB rather than 77 KB for one hero. Background Fallback isn't per device.
- **Image Box always stacks below 768 px,** whatever its position setting, as the side-by-side CSS sits in a
  `min-width: 768px` query. Its title also keeps the theme's h3 top margin and the image's inline-block gap, so the
  image is at least 16 px from the title. Global Widgets share every setting, so they can't share only a button's
  wording between differently styled buttons. Hello Elementor's own skip link still prints with a Theme Builder header.
- **Loop Grid's "include terms" takes a `term_taxonomy_id`, not the `term_id` the REST API gives** (`get_term_by`). They
  often match, so a wrong one only shows on some sites: check the grid has the right posts.
- **Elementor Pro's Loop Grid fails axe as critical**: the grid is `role="list"` but its cards aren't list items
  (`aria-required-children`). Elementor's own `elementor/document/wrapper_attributes` filter can add
  `role="listitem"` to each `\ElementorPro\Modules\LoopBuilder\Documents\Loop`. A grid of H3 card titles straight
  under a page's H1 also skips a level: put a Heading with Elementor's `elementor-screen-only` class above it.
- **Touch targets in a wrapping top bar:** an Icon List's Space Between is horizontal only, so a phone number and email
  that wrap stack 21 px apart (WCAG 2.5.8 wants 24). A global font beats the widget's own line height, so set the
  line height in the kit's font, per device.
- **Elementor's background `<video>` has `role="presentation"`,** which ARIA doesn't allow on video (axe, minor): swap it
  for `aria-hidden="true"` in the same script that adds the pause button.
- **Yoast through REST:** a collection request (`/wp/v2/posts?per_page=…`) can return the first item's `yoast_head_json`
  for every item; read each page's HTML instead. Yoast's "Show posts in search results" (`noindex-post` in
  `wpseo_titles`) is site-wide: SMEA's old site had it off, which is why every blog post was missing from Google.
  Writing `_yoast_wpseo_*` post meta is enough: Yoast's meta watcher rebuilds its indexable. Search settings change
  through `WPSEO_Options::set()`.
- **Alt text in Elementor:** an image with no alt falls back to its caption and then its title, but only for people
  allowed to see the attachment; visitors get `alt=""`. Write real alt text in the media library (SMEA keeps it in
  git, by file path, and a script applies it), and leave decorative icons empty on purpose.
- **@axe-core/playwright 4.14:** `analyze()` needs a page from `browser.newContext()`, not `browser.newPage()`, and it
  enters iframes itself (the `iframes: false` option does nothing), so YouTube's own player markup fails it.
  `.exclude('iframe[src*="youtube"]')` skips the player; check each frame's `title` yourself.
- **Compressing media without installing anything:** `docker run --rm node:24-alpine` with `apk add ffmpeg` gives
  libx264, AAC and libwebp. SMEA: three Home videos 86 MB to 15 MB at 720p, eight PNG photos 1 to 7 MB each to WebP at
  50 to 650 KB. WordPress makes WebP sizes from a WebP upload, so cards and galleries shrink too.
- **"Label: value" lines from a post's fields, with the value styled: an Icon List with Post Custom Field.** A
  dynamic tag's Before and After go through `wp_kses_post` one at a time, and Icon List prints its text through
  `wp_kses_post` too, so Before `Location: <strong>` and After `</strong>` give a bold value. Post Info is no good
  for this: its Custom item has no Before, and it strips everything but links. Give each item an empty
  `selected_icon`, or Icon List adds its default tick. Typed and dynamic lines can sit in the same list.
- **Rebuilding an existing WordPress site: take over its pages by slug, don't make new ones.** SMEA's sync tool looks
  up a page or project by slug the first time it pushes (`adopt`), so it keeps its ID, URL, SEO data and menu links,
  and WordPress keeps the old content as a revision. `get_page_by_path()` falls back to attachments, so check the post
  type of what it finds. Once real pages carry sync keys, a "prune what git doesn't have" step must never bin them.
  Read the client's copy from the capture of the live site (`templates/src/live.mjs`) rather than retyping it.
- **WordPress gotchas met while checking a rebuild.** `?s=` as a cache buster turns any URL into search results. Only
  administrators can edit the privacy policy page (`manage_privacy_options`), so an Editor-role check is sent away.
  Changing a post's or project's slug through the REST API stores the old one and WordPress redirects it by itself
  (not for pages). Divi posts keep their text in `[et_pb_*]` shortcodes inside `<!-- wp:divi/placeholder -->`, and
  their videos in a `padding-top: 56%` wrapper that shows as a blank box once Divi's script is gone.
- **Elementor's editor is ready when the document's own element can be found** (`elementor.getContainer(id)` doesn't
  throw). On a project or post, the Theme Builder template's elements reach the preview first, so "the preview has
  elements" isn't enough.
- **Never trust `$pagenow` for a security decision in WordPress.** It comes from `PHP_SELF`, so `/wp-login.php/%0Ax` runs
  wp-login.php with `$pagenow` as something else, and a plugin that also rewrites it can be tricked the same way. To
  know wp-login.php is running, use `did_action( 'login_init' )`. wp-login.php also takes `action` from `$_REQUEST`, so a
  POST overrides the query string: an exception for `?action=postpass` let a posted `action=login` through 2FA.
  Boost Essentials 1.1.0 has both bypasses. A security check that's a regex on a REST route needs the `i` flag, as core
  matches routes whatever their case. Write the attack as a test first and watch it fail: `tests/attacks.mjs`.


## Rebuilding a WordPress site (Mr Wardrobes Phase 1, 2026-11-11)

- **Map the old site from Elementor's own data, not from screenshots.** In a restored copy, `_elementor_data` in
  `wp_postmeta` holds every container and widget of every page as JSON; the theme builder's header, footer, single
  post, archive and loop item are `elementor_library` posts with `_elementor_conditions`; global widgets point at
  their template by `templateID`; links set with dynamic tags are `__dynamic__` → `internal-url` with a `post_id`
  (resolve it to the slug); the kit's `_elementor_page_settings` holds the colours and fonts. Hashing each page's
  tree shape (widget types and nesting, no text) shows which pages share a template: Mr Wardrobes' 12 room and
  furniture pages were one template, so one Services collection. LPagery's templates are draft pages with
  `{location}` and `{description}` placeholders. mrwardrobes `docs/block-map.md`
- **Capture a live site without reaching the client's tracking.** Crawl over plain HTTP, which runs no scripts. In a
  browser, allow only the site and the hosts that draw it, follow redirects yourself (`route.fetch({ maxRedirects: 0 })`,
  checking each `Location`: the browser's own follow-up doesn't come back through the route), block service workers,
  and block the site's own relays too: PixelYourSite can send Meta events from the server through
  `/wp-admin/admin-ajax.php`, and the tracking plugins' scripts are served from the site itself
- **WP Engine behind Cloudflare rate-limits a crawl and a browser run from the same machine:** 429s and a Cloudflare
  challenge on the site's own scripts and images, while the page itself still answered 200. The screenshot saved
  anyway, with no photos and no working menu. Run one thing at a time, two requests at once, and refuse to save a
  screenshot or write a crawl when any response was a 429, a 5xx or a challenge. When a restored copy of the site
  exists (a fallback), take the screenshots there: the same files, your own server, no tracking. mrwardrobes
  `design/wordpress/`
- **Capturing a Lovable share link (Mia Alma, 2026-11-12):** `lovable.dev/preview/<token>` redirects to the app's
  own host (`id-preview--<id>.lovable.app/?__lovable_token=…`) inside a frame on Lovable's page. The cookies that sign-in
  sets are partitioned to that frame, so a direct visit to the app's host is refused: record the sign-in address from
  the requests, open it again in a fresh context, and keep that context's storage state in memory for the capture.
  Scrub every file written: the app's host, the share token, any `eyJ…` artifact token in Lovable's injected script and
  the `lovp_…` project ID; collect secrets from Lovable's own hosts only, or Google Fonts' `family=` values get scrubbed
  too. Hide `#lovable-badge`. Each element carries `data-tsd-source="/src/components/X.tsx:line"`, which shows which
  sections are the same component. mia-alma `scripts/capture/lovable.ts`
- **`tsx` and `page.evaluate`:** tsx names every function with an `__name` helper, and a function handed to Playwright
  runs in the page, where that helper doesn't exist (`ReferenceError: __name is not defined`). Add
  `window.__name = window.__name || ((f) => f)` with `context.addInitScript` (or `page.evaluate` on a blank page)
- **Fonts come in subsets:** Google Fonts (and Elementor's local copies) split a family into files by `unicode-range`
  (latin, latin-ext, cyrillic…). Key captured `@font-face` rules by their file, not family and weight, or the subsets
  overwrite each other and a font looks as if it can't draw accented letters. Check the language's letters in the
  real files: Tangerine has basic Latin only (no ą, ę, ł, ż), so a Polish page needs another script face
- **Trustindex keeps its reviews in the HTML,** inside a `<template>` its script unpacks: read the reviewer, date
  (`data-time`), stars and text from the page source, not the browser's text, which is empty
- **"Hello world" isn't always a sample:** a WordPress site can keep the default `/hello-world-N/` address on real
  posts. Read each post before the plan drops it
- **Two languages side by side without Payload's localisation (Mia Alma Phase 2, 2026-11-12):** a section's words in
  named `en` and `pl` tabs (`bilingual()`), single fields beside their twin (`labelPl`, `altPl`, `titlePl`), and one
  `localise(doc, lang)` that lifts the chosen tab into its parent (deep-merging a group set on both sides) and swaps
  the twins in, typed by a mapped `Localised<T>` (stop it at rich text, `{ root }`, or TypeScript recurses forever).
  Components keep reading `hero.title`. Polish required only with the page's switch on: a `validate` reading `data`,
  which Payload skips on drafts, so it bites on publishing; its error names the path ("Sections > Block 1 (Statement)
  > Polski > Text"). Conditions inside the tabs see the tab as `siblingData`: read `data`. `<html lang>` per language
  needs its own root layout (`app/(pl)/layout.tsx`); switching language is then a full page load. mia-alma
  `src/fields/bilingual.ts`, `src/utilities/lang.ts`
- **Next metadata merges by key:** a page's `description: undefined` lets the layout's through (use `null`), while
  `openGraph` replaces the layout's whole object, so leaving its description out is enough (its type refuses `null`)
- **`pnpm migrate:create` with many "created or renamed?" questions:** piping Enter into `script -qfc` loses the keys
  (they arrive before the prompt reads them). Drive it in a pseudo-terminal (Python `pty.fork`) that presses Enter
  only after the output has gone quiet, then read every `DROP COLUMN` and copy the old column into its new home
  before the drop (and back in `down`): "create" loses the data, "rename" can't be chosen reliably by script
- **Payload's `count()` takes no `draft` option** (it counts the main table); `find()` does
- **Keyboard-check the old site before porting it:** Elementor's menu parents with no address ("Rooms") are skipped
  by Tab, so their pages can't be reached by keyboard at all, and its default focus style is none. Tab through the
  header in a real browser and list what takes focus; it's a quick way to find fixes the port must make


## Every page at the root (Mr Wardrobes Phase 2, 2026-11-11)

- **One `[slug]` route for several collections.** `src/app/(frontend)/[slug]/page.tsx` looks the slug up in Pages,
  Services, Posts and Locations at once and draws the first match; every link, preview, revalidation, sitemap entry
  and breadcrumb takes its address from one helper (mrwardrobes `src/utilities/paths.ts`). A folder with no
  `page.tsx` doesn't claim its own address: `blog/page/[pageNumber]/` serves `/blog/page/2/` while `/blog/` still
  falls to `[slug]` (the Blog page). Remove the boilerplate's `redirects.ts` entry sending `/blog` to `/posts` when
  the site's blog really is at `/blog/`
- **A slug shared across collections is checked after the save, and only on publish.** Payload's `slugField()`
  writes a slug generated from the title in a field `beforeChange` hook, which runs after the collection's
  `beforeChange` and alongside the other fields' checks (`Promise.all`), so neither sees it. An `afterChange` hook
  that throws rolls the save back. Skip drafts: autosave would otherwise fail on every keystroke of a clashing slug.
  And in the admin's form a field's `validate` gets `previousValue` = the form's last value, not the saved one, so it
  can't tell an unchanged slug (mrwardrobes `src/hooks/uniqueRootSlug.ts`)
- **In the production build the admin shows a server refusal only as a toast.** Payload's REST error answer keeps
  `data` (each field's message) only when `instanceof ValidationError` holds, which fails across the bundled
  chunks, so the admin can't mark the field: Payload's own required-field errors read "The following field is
  invalid: Service" with nothing on the field. A thrown `APIError`'s class name is minified to `""`, and with no
  name the answer is "An unknown error occurred.": set `error.name = 'APIError'` and the message (your reason) is
  the toast. To do in the core: a config `afterError` hook that puts `data` back by its shape, for every site
- **Next's `redirect()` and `permanentRedirect()` don't add the trailing slash** with `trailingSlash: true`: write
  `/blog/`, not `/blog`, or it's two hops. The core's `PayloadRedirects` has the same gap (to fix before a site's
  redirect map goes live)
- **Globals are cached on disk** (`unstable_cache` in `.next/cache/fetch-cache`, kept across restarts): a change made
  straight in the database, such as switching two-factor off for a local test admin, isn't seen until that folder is
  cleared or the global is saved through Payload

## Porting a WordPress (Elementor) site (Mr Wardrobes Phase 2, 2026-11-11)

- **Measure the old site, don't read it off screenshots.** A Playwright script that walks
  Elementor's containers and widgets and prints each one's box, padding, gap, background and type
  (`getComputedStyle`) at 1440, 820 and 390px gives the exact scale, spacing and breakpoints. The
  kit's own settings (`system_typography`, `system_colors`, button and container settings in the
  database) give the tokens. Fonts: fetch the Google Fonts CSS the old site links, with a modern
  browser's user agent, and self-host the latin variable files it names.
- **Content from Elementor's data, then the copy fixes by script.** Convert each page's
  `_elementor_data` into the new blocks (hero, image and text, card grids, tiles, accordions) and
  apply the fixes as code: a US to UK spelling map, sentence case with a list of names to keep
  (London, TikTok, Mr Wardrobes; parts after a hyphen; after "&"), each em dash replaced by the
  punctuation that reads right, the agreed claim changes. Print every change to review, then keep
  the result as the seed's `content.json`: the words live in one reviewable file, not in seed code.
- **Seed photos by their WordPress address at seed time,** not in git (283 photos were 59 MB):
  from the fallback copy or a folder of the backup's uploads. Cache them in `os.tmpdir()`: the
  Docker app folder belongs to root and the app runs as `nextjs`, so a cache under `process.cwd()`
  fails on the server.
- **A slideshow hero and LCP.** Chrome counts a later slide as the largest paint if it paints
  "larger", and an image fetched smaller than it's drawn counts smaller: with `object-fit: cover` in
  a tall phone hero, a first photo fetched at `100vw` lost to the next slide. Fetch the first photo
  wider on phones (`sizes="(max-width: 767px) 150vw, 100vw"`), preload it, and add the other slides
  only after `load`. Don't preload the fonts either on such a page: two variable fonts (80 KB)
  shared slow 4G with the photo; `next/font`'s size-matched fallback keeps the text steady.
- **Trustindex widgets** (Google reviews, TikTok feed): insert their loader with the widget's code
  in its address (`loader.js?<code>`, `loader-feed.js?<code>`) inside the box, when it comes near
  the screen; the widget draws where the script is. The WordPress plugin's `tiFeedWidgetData` way
  works on the first page only: after a client-side navigation the feed stays blank. They load
  stylesheets and fonts from `cdn.trustindex.io`: the core's `SiteSecurity` has `styles`, `fonts`
  and `media` for embeds like these.
- **A new required field in a saved global breaks the migration on the server.** A link's label
  inside a new group on the Footer became `ADD COLUMN … NOT NULL` with no default, and a server
  with a saved footer refuses it. Edit the migration: add the column, `UPDATE` the saved row, then
  `SET NOT NULL`. Test a migration the way the server will meet it: seed the previous commit in a
  `git worktree` (node_modules linked, `.env` copied), then run the new migration over that.
- **Regenerating a migration locally:** if `migrate:down` fails (here: enum types left behind),
  drop and recreate the local `public` schema and run every migration again, rather than deleting
  the migration and leaving the database out of step with the files.
- **Sentence case keeps a name before an apostrophe.** "Trusted by London’s most discerning
  homeowners" came out as "london’s": the list of names to keep was checked against "London’s".
  Strip a possessive ("’s") before checking, and search the result for lowercased names afterwards.

## A link to set a password instead of a password (B24, HomeLyfe, 2026-12-18)

- **Payload's own reset page does the work:** save a long random token and an expiry on the account
  (`resetPasswordToken`, `resetPasswordExpiration`, through `payload.db.updateOne`, as "Forgot
  password?" does) and send `/admin/reset/<token>`. Setting the password ends the token and logs the
  admin in, so two-factor's hold on the log-in still applies
- **Payload's create form always asks for a password** on an auth collection (it shows the boxes
  while there's no id). A `ui` field can fill `password` and `confirm-password` through `useField`
  and hide `.auth-fields__changing-password`; the server then never needs to accept an account
  without a password
- **A field nobody may create or update can't be set from a collection hook either:** write it
  with `payload.db.updateOne` (with the hook's `req`, so it joins the save's transaction: a separate
  write would wait for the row the save holds)

## Google reviews from the Places API (the reviews module since B23, HomeLyfe, 2026-12-18)

- **The Places API gives five reviews at most,** the ones Google finds most relevant, with the overall
  rating and count; no sorting by newest and no paging. Good enough for a reviews section, and it
  needs no approval from Google, only the Maps keys. The Business Profile version below needs
  Google's approval (a Business Profile verified for 60 days), so it's parked
- **Google's terms for Places content:** shown as it comes, never stored (not even cached on the
  server), each review with its author and a link to it on Google, Google Maps' logo unchanged at 16
  to 19px, and a note saying how they were chosen and ordered (and that they're filtered when only
  five-star ones show)
- **Each look is billed** (the reviews field is the pricier tier: 1,000 a month free per billing
  account, then about $25 per 1,000, December 2026). Ask only as the section comes near the screen,
  share one answer across a visit's pages (in the page's memory, never storage), and limit each
  visitor, not the site, so one script can't run up the bill and every real visitor still sees them
- **Google's ready-made panel** (Places UI Kit, `gmp-place-details`) needs the Maps JavaScript API
  and the Places API (New) on the browser key, 10,000 free a month; it looks like Google, not the
  site, so it's the fallback rather than the default
- **Removing an admin component from the core leaves it in each site's
  `src/app/(payload)/admin/importMap.js`,** and the admin then fails to build. Run
  `pnpm payload generate:importmap` in each boilerplate and site after a sync that removes one

## Google reviews without a widget (the Business Profile module, parked in B23; Mr Wardrobes, 2026-11-11)

- **The Business Profile APIs take an OAuth sign-in, not an API key**, and Google must approve the
  Google Cloud project first: the "Application for Basic API Access" form with the project number,
  from someone who manages a profile verified for 60 days or more that lists a website. Until then
  the quota is 0 and every request answers 429; the connection panel says so in words. Approval is
  per project, so one Shad Digital project and OAuth client serve every client site. Google's
  policy allows that (you may not make end-clients apply for their own project) but not giving a
  client the project's credentials ("indirect access"): the client secret stays encrypted in each
  site's admin, and each site holds only its own client's sign-in.
- **The Places API is the wrong tool for this:** 5 reviews Google picks, charged per request after
  1,000 a month, and its terms forbid storing them. Free review widgets (and Trustindex's free
  plan, which only displays through its WordPress plugin) carry the vendor's logo, view caps and
  their script.
- **Google's content may only be kept temporarily** (Business Profile APIs policies: "no more than
  30 calendar days", not "manipulated or aggregated"): the site keeps copies that every sync
  refreshes, deletes a review gone from Google, stops showing anything not refreshed for 30 days,
  deletes everything on disconnecting, shows the reviewer's own words unedited, and takes the
  average and count from Google rather than working them out.
- **Only delete local copies when the totals match.** "No next page" doesn't prove everything arrived:
  compare what came back with the count the API gives, above all with an alpha API (core v1 review,
  2026-12-17: one review back of 40 would have deleted the other 39 and the admin's choices).
- **One odd record shouldn't fail the whole batch.** Refuse an answer when its shape is wrong, not when
  a single item is incomplete: one review without stars stopped every refresh.
- **Reviews have their own API since 8 December 2026,** the Business Profile Reviews API
  (`businessprofilereviews.googleapis.com/v1alpha`, guide: developers.google.com/my-business/content/reviews-api).
  It drops the account from the path, sends the stars as a number, has no `isAnonymous` and gives the
  average through `reviewSummary`. It's an alpha (Google: not for production, 30 days' notice of
  changes), so `listReviews` falls back to the v4 API, which has no end date, and refuses an answer
  that doesn't add up rather than deleting the copies. Enable both where the console shows both.
- **"API switched off" names the API and the project number** (Google's `SERVICE_DISABLED` answer
  carries them). The first call, the account list, is the one that fails first, and that isn't a
  reviews API (HomeLyfe, 2026-12-16): compare the project number with the one the APIs were enabled in.
- **The v4 reviews path joins two APIs' names:** the account from the Account Management API
  (`accounts/1`) and the location from the Business Information API (`locations/2`, which carries
  no account): `accounts/1/locations/2/reviews`. Check both names' shape before they go into an
  address. A review in another language comes as "(Translated by Google) … (Original) …": keep the
  original.
- **There's no sandbox:** test the sync with Google's answers faked through `fetch`, in a
  `payload run` script against the real local database (creates, edits, deletions, an admin's
  choice surviving a sync, refusals). A script outside the project needs a `.mts` name (top-level
  await) and a folder with a `node_modules` link to the project's, or its imports don't resolve.
- **Format core files with the site's Prettier before syncing.** A site's `lint --fix` rewraps a core
  file it receives unformatted, and the next `core:sync` then refuses it as "edited there".
- **A partial global update keeps what it leaves out,** secret fields included (checked with
  `updateGlobal` on a group missing its `secretField`): a route can save part of a group. The
  reviews connection still keeps its own hidden global, written only by its routes and the sync,
  so a Site settings form left open can't save an older connection over a newer sync.
- **lucide's `StarHalf` draws only the left half:** for a 4.5 rating, lay it over an outline `Star`.
- **Never revoke a sign-in on a shared OAuth client.** Revoking any of a user's tokens ends their
  whole grant to the client: with one Shad Digital client for every site, disconnecting staging
  would cut off live (and every other site the same account connected). Disconnecting forgets the
  token; the account's owner removes the app in their Google account when nothing uses it.
- **Serialise a sync with the changes that can race it,** and check the connection again before
  writing: the scheduled task can run in another copy of the module than the admin's routes (an
  in-memory lock doesn't reach it), so a sync that started before a profile change or a disconnect
  would otherwise write the old profile's data back. Make its writes safe to run twice (a create
  that hits the unique review id becomes an update) and let the scheduled task delete leftovers.

## TikTok videos without a widget (the tiktok module, Mr Wardrobes, 2026-11-12)

- **TikTok's oEmbed no longer gives a cover, title or author** (checked 12 Nov 2026): it answers
  every video number, real or not, with only the player's iframe. So it can't check a link, and
  covers are uploaded in the admin until the Display API (which needs an approved TikTok app) can
  bring them. The post's number holds its date: the top 32 bits are the time in seconds.
- **Load TikTok's player only on play, never in the cards.** Each player is about 1.2MB and 40
  requests before it plays, shows TikTok's own cookie notice over the card, and sets TikTok's
  cookies. Tried in the cards with lazy loading (and then only once half a card was on screen):
  still 3 players and 100 requests on a desktop, and a cookie banner on every card. Cards that
  load it on press, as YouTube's do, load nothing from TikTok until a visitor chooses a video.
- **TikTok's player refuses headless browsers now and then** ("Server error", errors 2005 and
  2008), and TikTok limits players per site: check playback in a real browser, not Playwright.
- **An error thrown from a hook loses its words in the admin.** Payload's REST error reply keeps a
  `ValidationError`'s field messages only when `instanceof` matches, and inside the Next server the
  class a site's hook imports isn't the one Payload checks against: the admin then gets "The
  following field is invalid: url" and no message. Put the check in the field's `validate`, which
  Payload raises itself: a hook that finds a problem notes it on `req.context` for the field's
  check to return. (Subscribers' mobile number throws from a hook the same way: worth moving.)
- **An operation given `req` replaces `req.context` with a copy**, so a hook that runs one (a
  `payload.count` with `req`) and then writes to its own `context` argument writes to an object
  nobody reads again. Write to `req.context` after the nested call.
- **Files another account owns break `core.mjs sync`.** Node's `copyFileSync` onto a file owned by
  someone else (the `dev` account's commit) fails with EPERM and deletes the destination first. If
  a sync stops that way: find them (`find . -not -user $USER`), replace each with a copy you own
  (copy, delete, copy back), check the half-synced files match `core/`, then sync with `--force`.

## Wide screens in an Elementor port (Mr Wardrobes, 2026-11-12)

- **Check a port at 1920 and 2560, not only 1440.** Below 1700px Elementor's boxed width and its
  padding look the same as any container, so a port measured at 1440 can still be wrong on a
  desktop monitor. On Mr Wardrobes the boxed width (1600) is the content's width, with the 50px
  padding only taking over on narrower screens: `width: min(1600px, 100% - 100px)`, not 1600
  including the padding.
- **Full-width sections stay full width.** A section whose photos run to the screen's edge keeps
  its words a fixed distance from the edge (Elementor's padding), not lined up with the container.
  Lining them up squeezed the words to half their width at 2560.
- **Elementor's header row shrinks its items together.** The logo and the button's box have
  natural widths (320 and 352 here) and shrink in proportion as the screen narrows, the menu keeps
  its width and spare room is shared between them: `flex: 0 1 <natural width>` with
  `justify-content: space-between` reproduces it to within a pixel or two. Measure at several
  widths: a fixed width matches only one.
- **Read the old site's values, don't fit them.** `getComputedStyle` on the old page (min-height,
  padding, flex) answered in one run what several rounds of side-by-side screenshots couldn't.

## Tables in rich text (Mr Wardrobes' posts, 2026-11-12)

- **Payload 3.91's table feature is `EXPERIMENTAL_TableFeature`, key `experimental_table`** (not
  `table`, which is the client feature's): `lexicalWithout('experimental_table')`. Its built-in
  JSX converter draws grey borders and padding inline, which a site's CSS can't override: the
  core's `tableConverters` (src/core/richText.tsx) draw plain markup with `th` and `scope` for each
  site's `.rich-text-table`. Regenerate the import map after adding it, then open a post with a
  table in the admin.
- **Seeded tables need column widths**, or the admin's editor draws each column a few letters
  wide: `colWidths` on the table node. The site ignores them (tables are full width).
- **The WordPress REST API is the quickest source for posts** (`/wp-json/wp/v2/posts?_embed=1`):
  title, slug, dates, categories, the featured image with its alt text, and the HTML body. A
  restored copy answers with its own address in internal links: strip both hosts.

## Photos from WordPress (Mr Wardrobes Phase 3, 2026-11-12)

- **`upload.formatOptions` on a collection converts every JPEG, PNG and GIF**, logos included:
  email can't show WebP, and the Email global's logo field accepts only PNG, JPEG and GIF, so no
  upload could be the email logo again. Convert in a `beforeOperation` hook instead, which runs
  before Payload reads the file: replace `req.file` (`data`, `mimetype`, `name`, `size`, and
  write `tempFilePath` too when there is one) and leave transparent PNGs alone. The sizes and any
  crop made in the upload drawer then start from the WebP (mrwardrobes `src/collections/Media.ts`).
  `beforeOperation` runs before Payload's access check, so an anonymous `POST /api/media` would be
  decoded before its 403: return early unless `args.overrideAccess` or `isAdmin(req.user)`
- **An image size with JPEG `formatOptions` puts a transparent PNG on black**, and the share size
  crops a wide logo to its middle. Logos in structured data use the original file
  (`originalImageUrl`, src/core/seo/meta.ts); share images stay JPEG, as WhatsApp's and some
  apps' link previews don't reliably read WebP
- **next/image's `quality` snaps to the nearest entry in `images.qualities`**: with `[80, 100]` an
  image with no quality of its own (75) gets 80, so the lowest entry is the site's floor
- **WebP at 90% for the stored photo, 85% for its sizes and 80% from next/image** looked the same
  as the JPEGs side by side (a 174 KB JPEG became 74 KB, a mean difference of 1.3 in 255); Mr
  Wardrobes' 135 photos are 12.4 MB as stored, 2560px at most
- **WordPress's `-e1788442352774` file is an edit** made in its media library: a file of its own,
  with its own resized copies, beside the original, and both can be in use. To find every copy of
  one file, strip only `-300x200` and `-scaled`
- **Copies of one photo under different names** (WordPress sites collect them) show up with a
  perceptual hash: sharp to 9 by 8 grey pixels, one bit per neighbouring pair, copies within a few
  bits. Mr Wardrobes' 283 photos were 140, each dropped copy's address kept on the photo kept
- **A seed's uploads on their own request (`uploadReq`, for S3) run outside its transaction**, so
  photos the seed deleted inside it still hold their names and every new one gets `-1` (the
  boilerplates delete old photos at the end, so their reseeds swap between `x.webp` and
  `x-1.webp`). Give each upload request the seed's transaction:
  `Object.assign(await uploadReq(payload), { transactionID: req.transactionID })`
- **A seed run as a script can't clear a running server's `unstable_cache`**: it lives in
  `.next/cache/fetch-cache` and survives restarts. Locally, delete that folder after `pnpm seed`;
  on a server, seed from the admin's button
- **Old photo addresses as a route, not 1,000 redirects**: each photo keeps its WordPress
  addresses (a `hasMany` text field), and `/wp-content/uploads/[...path]` looks the stem up
  (cached, cleared when a photo changes) and sends a resized copy to the smallest size at least as
  wide. robots.txt must allow `/api/media/file/` under its `/api` rule, or search engines can't
  fetch the photos

## Two-language fonts and a Lovable port (Mia Alma Phase 3, 2026-11-12)

- **next/font's metric fallback breaks a font split into subsets.** Each `localFont` puts its
  adjusted Arial fallback into its own variable (`'montserrat', 'montserrat Fallback'`). Listing the
  Latin font, then the Latin Extended one, in a CSS stack means Arial sits between them and has
  ą, ę, ł, so the browser takes Polish letters from Arial (heavier, the wrong shape). Give every
  subset font `adjustFontFallback: false` and put the real fallbacks at the end of the stack.
- **next/font options must be literals:** a helper like `declarations: range(LATIN)` fails the
  build ("Font loader values must be explicitly written literals"); write the unicode-range out.
- **Root layouts in route groups share one font manifest** (Next 16): a font imported only by the
  Polish root layout is still preloaded on English pages. For a face only one language uses, skip
  next/font: a plain `@font-face` over `public/fonts` (fetched only when text uses it) and
  `preload(href, { as: 'font', … })` from `react-dom` in that language's layout.
- **Subset Google's Latin Extended files** to what the languages need: Latin Extended-A
  (U+0100–017F) covers Polish, Czech and the rest of central Europe at a quarter of the size
  (Montserrat 71KB to 16KB). `subset-font` (HarfBuzz, in a scratch folder) keeps variable axes.
- **Don't trust Lighthouse's simulated LCP on localhost:** everything downloads before the first
  paint there, so its model counts every early request (all fonts, all scripts) as something LCP
  waited for (4s simulated, 129ms observed, 1.6s with `--throttling-method=devtools`). Measure
  the target on staging; fewer font bytes is still what moves it.
- **Tangerine has no Polish letters** (nor do several Google script faces): check a script face's
  subsets before choosing it for a two-language site.
- **A Payload `ValidationError` inside a transaction rolls the whole transaction back** (update
  calls `killTransaction` before rethrowing). Catching it and carrying on runs the rest outside any
  transaction. In a seed, do "try to publish" steps after the commit, each with its own
  `createLocalReq`.
- **Seed content as data files** (one per page, markers for images by source URL, links by page
  key, markdown for rich text, resolved by the seed) lets several agents transcribe pages in
  parallel against one small typed kit, and keeps the seed's logic in one place.
- **`migrate:create` asks once per new enum and table, each listing every candidate to rename
  from**, so a large port can ask hundreds of questions with lists far longer than a screen. A
  driver that answers "create" must look for "created or renamed" anywhere since its last answer,
  not near the end of the output. Then search the migration for `SET NOT NULL` and enum casts:
  rows the old schema allowed (a header item with no label, a hero "text link") fail them on boot.
- **Lighthouse on WSL:** chrome-launcher thinks it's Windows (`mkdtemp 'undefined:/Users/...'`).
  Start Chromium yourself with `--remote-debugging-port=9333` and run `lighthouse --port=9333`.

## Forms, events and the shared repo (Mia Alma Phases 5–7, 2026-11-12)

- **A form in two languages can't be a form builder form:** its labels and options are one
  language. Build the site's own form (labels and options in a bilingual global, fixed option
  values in code) and keep the core's pieces: `checkSpam`, `checkPhone`, `attributionFrom` and
  `AttributionField`, `Honeypot`, `useCaptcha`, `renderEmail`. Send its emails with `after()` from
  `next/server` in the server action, so the visitor isn't kept waiting.
- **"Send once" emails from a drafts-enabled collection:** don't keep a "notified" flag on the
  document itself. A stale admin form sends the old value back, two quick publishes both read it
  unset, and a background `payload.update` without `draft` merges onto the latest autosave draft and
  publishes it. Claim the recipients atomically instead: `UPDATE … SET told = true WHERE … AND told
  IS NOT TRUE RETURNING id`, then email exactly those.
- **Places on an event:** lock the event's row (`SELECT … FOR UPDATE`) inside the transaction, count
  in SQL, then save; the admin's own changes that take places go through the same check in a
  `beforeChange` hook (Payload's admin operations already run in a transaction).
- **A seed that keeps a collection must keep its images too:** the seed deleting "every old image"
  nulls the kept documents' uploads through the foreign keys.
- **`trailingSlash: true` and path comparisons:** the proxy is asked for `/unsubscribe/` and
  `/privacy-policy/`, so compare with `samePath` (`src/core/paths.ts`), never `===`.
- **`scripts/core.mjs sync` fails with EPERM** for a user other than the files' owner (shared
  folders with ACLs): Node's `copyFileSync` sets the copy's mode, which only the owner may do, and the
  sync removes each destination file first, so a failed run leaves it missing. Sync as the owner;
  `cp` (which doesn't set the mode) works for anyone with write access.

## A booking without a calendar (Mr Wardrobes Phase 5, 2026-11-13)

- **The site's own bookings as the busy times:** with Google Calendar parked, the free times are
  the working hours less the consultations the site holds (requested or confirmed) and the blocked
  times the team enters, with "how many at once" counted over bookings that overlap within the
  buffer. The same `slots.ts` as shad.digital's, with Google's busy times swapped for the site's.
  Amelia's settings are in a WordPress backup: `wp_amelia_services` (duration and buffers in
  seconds), `wp_amelia_providers_to_weekdays`, `wp_amelia_custom_fields(_options)`, and
  `wp_options` → `amelia_settings` (`general.minimumTimeRequirementPriorToBooking`,
  `numberOfDaysAvailableForBooking`, `defaultAppointmentStatus`). Read only those: never print
  customers' rows, and pick keys out of `amelia_settings` rather than dumping it (it holds the
  reCAPTCHA secret)
- **A form with photos posts to a route, not a server action:** server actions refuse bodies over
  1MB unless `serverActions.bodySizeLimit` is raised for every action. A route (as careers'
  `/next/apply`) checks the rate limit and `Content-Length` before reading the body. Shrink photos
  in the browser first (a canvas to 2000px JPEG: a few hundred KB, and the location data gone) so
  they fit as attachments on the team's email
- **Payload's upload names count up:** a second `photo-1.jpg` is saved as `photo-2.jpg` after a
  query and a file check for each number already taken, so fixed names slow every upload as the
  folder fills. Name uploads uniquely (the record's reference)
- **HEIC:** Payload's own type check reads only the `heic` and `heix` brands (image/heic) and
  `mif1` (image/heif) as photos; bursts and sequences (`hevc`, `msf1`…) come back as other types
  and the upload throws. Accept only those brands, and save the booking even if one photo fails
- **A repeated send needs a reference the browser already holds:** make the booking's reference
  in the browser (a random UUID) and send it with every step, so a send repeated after a lost
  reply finds the first even when an earlier step couldn't be saved. The server takes only a
  UUID's shape and updates only an unfinished record less than a day old
- **Emails that are the team's only notice get retries:** queue them as jobs with the save
  (`payload.jobs.queue`), then run them straight away in `after(() => payload.jobs.runByID(…))`; a
  failed one stays queued for the cron. One job per email, so a retry doesn't resend the other
- **Dates in `en-GB` gained a comma** after the weekday ("Wednesday, 18 November") in newer locale
  data; British style has none, so take it out after formatting
- **A form across steps:** one `<form>` with each step's fieldset `hidden`, so the browser keeps
  every answer and `new FormData(form)` sends them all. Check each step with the server's own rules
  before Next, clear a field's error as it changes, and move the focus to the step's heading. A
  `fieldset` styled `display: flex` shows even when `hidden`: add `[hidden] { display: none }`

## Logos come from a collection (shad.digital technologies, 2026-11-24)

Shad, 24 November 2026: "if we need to add logos for technologies or accreditations, we should be
able to add them from a collection like we do FAQs or Team members, otherwise it's hardcoded and we
can't change logos if we need to."

- **Never hard-code a set of logos** (technologies, accreditations, partners, payment methods,
  "as seen in"). Put them in a collection (name, logo) and let sections pick from it with a
  `relationship` (`hasMany`, which the admin lets you drag into order). A fixed list in the code,
  or a `select` of keys, means a developer and a migration for every new logo, and no way to swap
  one when a brand changes its mark. shad.digital's `Technologies` collection is the pattern
  (`src/collections/Technologies.ts`, shown by `src/components/TechLogo`)
- **Brand logos from Simple Icons** (the `simple-icons` package, CC0, 3,400+ brands, n8n
  included): the admin types the logo's slug from simpleicons.org (`n8n`, `nextdotjs`), a field
  `validate` checks it against the package with a message saying where to find it, and a
  `beforeChange` hook stores the SVG path on the record. The package is several MB, so load it with
  `await import('simple-icons')` only when saving: pages draw the stored path and never load it.
  Show the marks in one colour (`fill="currentColor"`), only to say you work with the brand
- **Not in Simple Icons** (often removed at the owner's request: C#, Magento, Power BI): an upload
  field beside the slug. A one-colour logo can still take the text colour: use the file as a CSS
  mask (`mask: var(--logo) center / contain no-repeat; background-color: currentColor`, the URL
  passed in a custom property). **Accreditation badges** (Cyber Essentials, trade bodies, the ICO)
  usually must keep their official colours and artwork: show the image as it is, never recoloured,
  and follow the scheme's rules on where it may appear
- **Moving a `select` list to a relationship loses the choices** unless the migration carries them:
  `migrate:create` just drops the `<table>_<field>` tables. In the same migration, before the drop,
  create the records and insert `<collection>_rels` rows (`order`, `parent_id`, `path`, `<slug>_id`).
  The path is `<block _path>.<block _order - 1>.<array>.<row _order - 1>.<field>`, so versions get
  `version.layout…` from the block's own `_path`; convert every version, not only the latest.
  Keep the key-to-id map in `payload_kv` so `down` can rebuild the old list, and delete the rels
  rows that only held the new relation before `down` drops their column
- **`import 'server-only'` breaks the command line** in anything the Payload config loads: `payload
  migrate` and the seed run outside Next, where the package throws
- **`migrate:create` with many "created or renamed?" questions hangs** when all the answers are
  piped in at once (`printf '\r\r\r'`): the keypresses arrive before the questions. Pace them:
  `(for i in $(seq 1 40); do sleep 3; printf '\r'; done) | script -qfc "pnpm migrate:create <name>" /dev/null`,
  then check the migration for unwanted renames

## Reading a business's own website (shad.agency build-preview, 2026-11-29)

- **Test a page's path, never its whole address**, when a script skips pages by keyword: gather
  skipped every page holding "account" (meant for login pages), which on an accountant's domain
  was every page. Match `new URL(href).pathname`, not the string with the host in it
- **Coloured text must pass on every background it sits on**: the brand checked links and
  eyebrows against the page only, so on a tinted section a grey accent missed AA by a hair. The
  core's `textTone` now takes every background (`primaryText` and `accentText`: the page and the
  tint); a template with its own tinted surface checks against that as well
