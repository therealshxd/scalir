# Playbook

How each phase of a build is done with this boilerplate. The plan itself
(checkboxes, progress log) is the project's `PROJECT_PLAN.md`; the pitfalls
are in [LESSONS.md](LESSONS.md); servers are in [deployment.md](deployment.md).

## Working rules

- Commit to `staging`. `main` is protected and changes only through a
  `staging` → `main` pull request; merging deploys live. Never force-push.
- Nothing merges into `main` until the client has approved staging.
- Every schema change (collection, global, block, field): `pnpm
  generate:types`, then `pnpm migrate:create <name>`, and commit the
  migration. New admin components: `pnpm generate:importmap`.
- Before pushing: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, and
  look at the result in a browser (`pnpm start`).
- Every word on the site editable in the admin; never invent reviews,
  ratings, client names or results.
- British English for all content unless the client has specified otherwise
  (recorded in `docs/brief.md`).
- One dated line in the progress log for each finished task.

## Skills

Use these at each step (loaded with the Skill tool or `/<name>`), instead of working from memory.
Say in the progress log or the phase report what each review found.

| When | Skill | For |
|---|---|---|
| Before Phase 0 | `service-site-brief` | the brief and the Lovable prompts or Figma design brief |
| Design (Figma) | `figma:figma-generate-design` | a first draft of the design in Figma from the brief, if wanted |
| Design, before the client signs it off | `design:design-critique`, `design:accessibility-review` | hierarchy and consistency; contrast, touch targets, focus and reading order in the design |
| Phase 2, Figma | `figma:figma-design-to-code` | load before the first Figma connector call |
| Any Payload code | `payload` | collections, fields, hooks, access control, queries; then https://payloadcms.com/docs/v3/llms-full.txt |
| Any Next code | (docs) | `node_modules/next/dist/docs/` |
| Running the site to look at a change | `run` | starting it and taking screenshots |
| Wording of buttons, empty states, form messages | `design:ux-copy` | |
| End of every phase | `/code-review` | the phase's changes; fix what it finds before asking for review |
| Large or messy changes | `/simplify` | reuse and tidying, after the review |
| Phases touching forms, uploads, access, logins, secrets | `/security-review` | |
| Phase 5 | `searchfit-seo:technical-seo`, `searchfit-seo:schema-markup`, `searchfit-seo:ai-visibility`, `searchfit-seo:broken-links`, `searchfit-seo:on-page-seo` | crawlability, the structured data, how AI assistants see the site, dead links |
| Phase 6, before the release pull request | `engineering:deploy-checklist`, `design:accessibility-review` | migrations, switches, rollback; a manual accessibility pass beside `pnpm qa:a11y` |
| Handover | `engineering:documentation` | the client's editing guide |

## Before Phase 0: brief and design

Run the `service-site-brief` skill (`/service-site-brief <client> <notes or
URL>`). It writes `docs/brief.md` (discovery: services, pages, contact
cards, careers, proof, content owed) and the design document for the tool
chosen:

- **Lovable:** `docs/lovable-prompt.md`, prompts whose build rules keep the
  design portable to the boilerplate's blocks. Build the design in Lovable,
  then export it to `design/lovable/`.
- **Figma:** `docs/figma-brief.md`, the pages and sections and the file rules
  (frames named by route, sections by block, colours as variables named after
  the brand tokens). Design it in Figma (by hand, or with a first draft from
  Claude through the Figma connector), then list the file and its frames in
  `design/figma.md`.

Agree the brief and the design with the client before Phase 0.

## Phase 0: repo, staging and coming soon

1. Copy the boilerplate (without `.git`, `node_modules`, `.env`,
   `public/media`, `private`) into `~/projects/business/client-sites/<slug>`.
   Lovable: put the export in `design/lovable/` (it's excluded from
   TypeScript, ESLint, Prettier, Tailwind and Docker; delete any `.env` it
   contains). Figma: `design/figma.md` with the file and frame links.
2. `node scripts/new-project.mjs --slug <slug> --name "<Name>" --domain <domain> --design <lovable|figma> --phone "<display>" --email <email>`.
3. `docker compose -p <slug> up -d`, `pnpm install`,
   `pnpm migrate:create initial`, `NODE_ENV=production pnpm payload migrate`,
   `NODE_ENV=production ALLOW_SEED=true pnpm seed`, `pnpm dev`.
4. Coming soon page: the design's logo as `src/assets/logo.png`, a background
   photo as `src/assets/hero.jpg`, colours in `src/styles/brand-tokens.css`
   (and in hex in `src/site.config.ts` → `email.palette`), fonts in
   `src/fonts.ts`. The wording is the **Coming soon** global and the phone and
   email the main contact card (Site settings → Company): enter the client's
   on staging and live. Its switch starts on for a live site that was never
   seeded, so live shows the page from the first deploy.
5. `git init`, create `shad-digital/<slug>` (private) with `main` and
   `staging`, protect `main`.
6. Dokploy: `docs/deployment.md` sections 1–5.

## Phase 1: design inventory

Map every section of every design page to a block in `docs/block-map.md`.
From Figma, the section frames are already named after blocks: `get_metadata`
on each page frame lists them, and `get_screenshot` shows them. Prefer
existing blocks with a style option over new blocks: Pages and
Services share one block library, so a section style built once can be used
anywhere. Note what the design has no block for, what each page's hero needs,
and the questions for Shad. **Stop until Shad approves.**

## Phase 2: porting a design

The blocks' markup and class names come from the first design built on the
boilerplate. For a new design:

1. **Tokens and fonts.** Map the design's colours to
   `src/styles/brand-tokens.css`. Self-host the exact font files the design
   loads (download the `.woff2` from the Google Fonts CSS it uses) with
   `next/font/local` in `src/fonts.ts`; `next/font/google` can serve a
   different build of the font.
2. **CSS.** Replace `src/styles/design.css` with the design's own CSS
   (everything from its `@layer base` down), unchanged. Keep
   `src/styles/components.css`: it styles the parts designs don't have.
3. **Markup.** For each block, open the matching Lovable component and make
   the block's JSX produce the same elements and class names. Keep the data
   flow (props from the block's fields) and the accessibility fixes (heading
   levels, labels). Run the original next to the build
   (`cd design/lovable && bun install && bun run dev`) and compare at 390,
   820 and 1440px.
4. **New blocks.** `src/blocks/<Name>/config.ts` (start with
   `hideSectionField` and, where the section has one, `sectionHeaderFields()`)
   and `Component.tsx`; add the config to `src/blocks/layoutBlocks.ts` and the
   component to `src/blocks/RenderBlocks.tsx`; `pnpm generate:types`;
   migration.
5. **Unused blocks.** Remove them from `layoutBlocks.ts` and `RenderBlocks.tsx`
   (and delete their folder) before the first staging migration, so the
   schema stays small.
6. **Seed.** Rewrite `src/endpoints/seed/index.ts` with the design's copy and
   images (put them in `src/endpoints/seed/assets`), then seed locally and on
   staging (`ALLOW_SEED` on, dashboard button, `ALLOW_SEED` off).
7. **Check.** `pnpm qa:crawl http://localhost:3000`, `pnpm qa:a11y`,
   screenshots against the design.

**From Figma** (`--design figma`): the same steps, reading the file through
the Figma connector instead of an export. Load the `figma-design-to-code`
skill before the first call.

- **Tokens:** `get_variable_defs` on the `Design system` page gives the colour
  variables, already named after the brand tokens; write them into
  `src/styles/brand-tokens.css`. Fonts: the Google Fonts families of the text
  styles, self-hosted as above.
- **Markup:** `get_design_context` on each section frame (named after its
  block) gives a React and Tailwind reference. It is a reference to adapt, not
  code to paste: keep the block's existing data flow, components and class
  names, and change what the design changes. `src/styles/design.css` holds the
  rules the design adds.
- **Compare:** `get_screenshot` of each desktop and phone frame beside the
  build at 1440 and 390px (and 820px, which Figma doesn't show: check it reads
  well between the two).
- A section named `New: …` has no block yet: build one (step 4).

## Phase 3: careers

Careers is the core's careers module (`src/core/careers`), listed in
`site.config.ts → modules`. For a trade with a licence (SIA, Gas Safe,
CSCS…) set `careers.qualification` in `site.config.ts`: it adds the licence
field to jobs, a filter on the careers page, and a licence number to
applications. For a trade without one, set it to `null`.

**A client who doesn't hire through the site:** take `'careers'` out of
`modules` before the first migration: no jobs, applications or CVs are made,
the careers sections leave the block library and the seed skips the Careers
page. A site that has careers can also switch it off in Site settings →
Features without losing anything.

**Galleries** (photos and videos of the client's work) are offered. Chosen at
setup (`--modules careers,galleries`), the seed makes the Gallery page and an
example gallery. Added later: put `'galleries'` in `modules`, run
`pnpm migrate:create add-galleries`, and make a Gallery page with the Gallery
index section, since gallery pages link back to `/gallery` (core/README.md →
Optional modules). **Video:** the Video section (a YouTube link or an upload
beside a heading and text) is in every site's block library; the seed puts one
on the About page with a placeholder video.

## Phase 4: forms and email

The enquiry form is a form builder form drawn by the core's `FormRenderer`
(`src/core/forms`); its emails are set on the form (Forms → Emails): leave the
notification's "Email to" empty to send it to Email → Sending → "Send form
notifications to", and use `{{*:table}}` for every answer, `{{field}}` for one,
and `[phone]`, `[phone: Sales]`, `[email: Sales]` for contact-card details.
Name a phone field `phone` (it is checked as a phone number). Every email is
drawn in the email design (Email → Design, with a live preview). The Resend
key or SMTP details (Email → Sending) and the Turnstile or reCAPTCHA keys
(Site settings → Spam protection) are entered at go-live; until then emails go
to the server log and forms rely on the honeypot and rate limit.

## Phase 5: SEO and GEO

Fill each SEO tab (titles typed there are used exactly as written), the
defaults, Search Console and business details in Site settings → SEO, the
analytics and cookie consent tabs, and the FAQs agreed with the
client: enter each question in **FAQs** (topic: Homepage, a service, or +
for a custom one) and choose it in the FAQ section of the page it belongs
to; a question can be on one page only. Check `/sitemap.xml`,
`/robots.txt`, `/llms.txt` and the structured data
(https://validator.schema.org).

## Phase 6: QA and launch

`pnpm qa:crawl <url>`, `pnpm qa:a11y <url>`,
`pnpm qa:lighthouse <url> / /about /contact` (expect accessibility,
best practices and SEO 100; SEO shows 69 while `NOINDEX` is on). Fix what
they find, get the client's approval on staging, then launch by swapping the
staging app in as live (`docs/deployment.md` §6) and run the checks again on
the live domain with `PREVIEW=1` while coming soon is still on.

### Mobile performance 95+ (shad.digital, 26 November 2026: home 87 to 99)

PageSpeed Insights is Lighthouse's mobile test with *simulated* slow 4G. Its keyless API runs out
of quota; `pnpm qa:lighthouse <live url> <paths>` runs the same test. Work from the report, one
cause at a time, measuring after each (LESSONS → Performance):

1. **Read what the largest paint is** (`largest-contentful-paint-element`) and its phases. A long
   *render delay* on text means the words are hidden or drawn late: text that writes itself on
   with what's under it waiting for it, or a client-only element such as a cookie banner. On
   phones show the supporting text at once; send the banner with the page (the core does, with
   `<Analytics stored={await storedConsent()} />`).
2. **A picture as the largest paint with a long load delay** is lazy: the first card of a list
   page and any hero picture take `priority` (`preload`, high priority, eager).
3. **Blocking time:** save a trace (`--save-assets`) and list the long tasks and what fills them.
   Many `UpdateLayoutTree` entries means forced restyles: a `:root:has(…) *`-style rule (every
   change restyles the page) or a script that measures between writes.
4. **Judge locally with real throttling** (`--throttling-method=devtools`). The simulated number
   is only fair on the live server: locally the scripts run before the first paint and the
   simulation counts them.
5. **Render-blocking CSS:** `experimental.inlineCss` paints about a second sooner on a slow phone,
   but makes every page bigger, and on some pages its scripts then run before the first paint
   (shad.digital's About went from 99 to 90-96 while the home page went from 96 to 99). Measure
   every main page before and after, and compare screenshots.
6. **Don't chase** "legacy JavaScript" or "unused JavaScript" in Next's own framework chunk: no
   supported fix, and neither counts towards the score.
7. **After the release** run each page twice (the image optimiser makes each size on its first
   request) and log the scores.

**The cookie policy** says only what the site has been seen to set: open the live site in a fresh
Playwright browser with the analytics hosts blocked (so the test isn't counted) and list
`context.cookies()`, localStorage and sessionStorage before answering the banner, after Reject
all and after Accept all. Name each tracker the site has switched on (the consent `version` in the
page shows which), how long its cookies last, and what uses no cookies. Admin-only cookies get a
line, not a list.

## Adding an API key for another service

Use `secretField` (`src/core/secrets.ts`) in Site settings, read it in
server code with `context: REVEAL_SECRETS`, and keep an environment
variable only as a fallback. Never return it from an API or pass it to a
client component.

## Content changes by migration (after launch)

Content is entered on live only. When a change to live's content has to come from the code (new
wording in the privacy policy, a list of delivery zones, placeholders filled in), it goes in a data
migration, tested on the staging copy of live and released by pull request like any other change
(`docs/deployment.md` → Staging: a copy of live):

1. `script -qfc "pnpm migrate:create <name> --force-accept-warning" /dev/null` makes a blank
   migration (no schema change)
2. Write it in plain SQL through `db.execute(sql…)`, never the local API: the local API reads with
   the latest schema and breaks on a server that is migrations behind (LESSONS → content
   migrations in plain SQL). JSON (rich text) is read, changed in code and written back
3. Change only what's still as expected (the exact sentence, the exact placeholder), so edits the
   client made on live stay; a page's published version and its latest draft both need it
4. Make `down` undo it exactly: put text back, or save what `up` replaced (in `payload_kv`) and
   restore it
5. Locally: up, check the result through the site or the API, down (exactly as before), up. Then on
   the staging copy, read its log, and show the client what will change before the pull request

Examples: WWMT's `privacy_policy_maps` (sentences added beside the ones they follow, in the page and
its latest version) and `delivery_zones_royal_mail` (zones matched by name, the old ones saved in
`payload_kv` for down).

- **A content migration keeps its JSON snapshot** like any other (`migrate:create` makes one; the
  next migration's diff starts from the latest). With no schema change it is the same as the
  one before.
- **Replacing a whole rich text** (a placeholder page given its content): check in code that it is
  still exactly as seeded, save what it replaces in `payload_kv`, and restore that in `down`
  (shad.digital's `cookie_policy_content`). Prettier on the migration file only, never on
  `src/migrations/index.ts`.


## Releasing after launch

Once live has content, each change goes out on its own branch, at the client's word:

1. `git fetch`, then `git checkout -b release/<what>-<date> origin/main`, and check
   `git status -sb` shows that branch **before the first edit** (on shad.digital one fix was made
   on `staging` by mistake and had to be moved across with `git stash`).
2. Lint, `tsc --noEmit`, tests, a build pointed at no database, and the change seen in a
   production build (`pnpm start`). A pull request whose body says what changed, how it was
   checked and what the client needs to do.
3. On the client's word: a manual backup of live (`docs/deployment.md`), checked arrived; merge
   through `gh api -X PUT repos/<org>/<repo>/pulls/<n>/merge -f merge_method=merge`; delete the
   branch.
4. Wait for the live build, then prove the new code is served: fetch the page's stylesheet or
   script and search for something new in it, in its *minified* form (`:has(~main .hero)`, no
   space), and read the start-up log for each migration.
5. Run the checks again on live, and add a dated progress log line (on `staging`).

**With staging closed** (the client's choice; nothing deleted, `docs/deployment.md`): test in a
local production build, and for a content migration read live's content from its public API
(`/api/pages?where[slug][equals]=…&depth=0`) to match it exactly.

## Handover

Create the client's admin and editor accounts, walk them through editing
pages and sections, contact cards, jobs, applications (CSV download),
enquiries and the Site settings tabs, and agree the care plan.
