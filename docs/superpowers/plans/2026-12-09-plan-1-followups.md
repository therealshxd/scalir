# Plan 1 follow-ups (carried into Plans 2 and 3)

Written at the end of Plan 1 (2026-12-09) from the build ledger, so nothing decided or deferred is lost.

## Notes Plan 2 (the Payload site) must act on

- --sc-* scoped to .scalir-tool; site needs its own scope/generator target
- embed.js unhashed → no-cache/short max-age; assets/* immutable; keep old hashed chunks for a deploy or two
- self-host Atkinson at weight 800 for the page h1 to match the comps.
- mount App section outside .prose / use not-prose; keep site CSS in Tailwind layers; no unlayered descendant element rules over the tool; add computed-style e2e inside a real Payload page.
- Hosting the embed: the host CSP needs 'wasm-unsafe-eval' (a core `wasm` option, per the design doc), plus the facts in apps/image-optimiser/README.md "Content Security Policy for host pages". Neither scalir.org nor app.scalir.org may send Cross-Origin-Opener-Policy: same-origin (it breaks the handover). The core sets no COOP today.
- The embed's download-zip, save-folder and preset events reach analytics only through the host page's `data-track` click tracking, not through `mount({ track })`.
- Decide the embed's document-level drop listener against any upload field on the page (skip `input[type=file]` and `[data-scalir-no-drop]`).
- Tokens: `--sc-*` exist only inside `.scalir-tool`; the site needs its own scope or generator target. Close the contrast-table gaps and add a cycle guard to tokens-css.mjs before reusing the tokens.

## Notes for Plan 3 (content, hosting, switchover)

- app.scalir.org needs its own Umami website id (analytics is host-gated in src/lib/analytics.ts) and a decision on what `optimise` means now that runs start automatically.
- Check the desktop app on a real release build before the next desktop release: Donate and brand links use target=_blank and Tauri has no opener plugin; `tauri dev` was never run (no Rust toolchain here).
- Touch behaviour was tested only in emulated Chromium.
- Hosting through GitHub builds (Shad Digital, 18 December 2026; Plan 2 Task 12 builds the workflow). In Dokploy, for each site app: `autoDeploy: false` (the GitHub source stays until the first upload replaces it) and a **1 GB memory limit** (`memoryLimit` 1073741824, Advanced → Resources; it applies at the next deploy). Nothing is built on the server.
- Staging from `dev` (scalir.shad.digital, `NOINDEX`, repository variable `DOKPLOY_STAGING_APP_ID`), live from `main` (scalir.org, `DOKPLOY_APP_ID`), as the core's workflow does. Staging comes first: build and check there before the switchover.
- Backups: a daily Dokploy backup for each Postgres (staging and live) to the `db-backups` destination, prefix `scalir/<environment>` (`scalir/staging`, `scalir/live`), keeping 14, set up when the database is created and proved with a manual run and a check that the file arrived in R2 (core LESSONS → Deployment and tooling → Database backups). Take one by hand before the switchover too.
- Move today's static scalir.org off server builds: it is built on the server by Dokploy's auto-deploy on every push to `main` (memory note, 2026-06-28). That moves to GitHub builds too, **at the switchover at the latest**: at the switchover the old app is replaced by the Payload app (uploaded by GitHub, auto-deploy off); the old static image stays deployable for two weeks as the rollback, so switch its auto-deploy off at the same time, and build any rollback by hand. app.scalir.org (the tool-only image from `apps/image-optimiser/Dockerfile`) and the SerpBear and Umami apps are also built on the server today: give app.scalir.org the same treatment (its own GitHub build, uploaded to Dokploy, 1 GB limit, auto-deploy off) or ask Shad if it should stay a server build because it isn't a Payload site.
- Before the first upload: crawl the standalone build locally or on staging (fonts, images, `/apps/image-optimiser/embed.js` and its assets, emails): standalone traces only what the code imports.
- Open: whether Scalir takes the shared "lean `main`" rule (Plan 2, Questions for Shad).

## Known limitations left open (minor, with reasons in the final review)

- Unique-name suffixes (-2, -3) are given in queue order among finished rows, so a row that finished first can be renamed when an earlier row finishes. Fix: assign by write order (`rev`).
- A preset deleted in one full-app tab can reappear when an older tab writes (merge-by-id union; no data loss).
- After Stop in the full app, re-picking the current goal no longer resumes; unfinished rows run when a setting changes or files are added.
- The full app's service worker precaches only one sample photo (the PNG), so samples partly fail offline.
- Compare trial jobs pass the raw prefix/name/suffix, so the preview alt text can show uncleaned names; downloads use cleaned names.
- Characters Windows rejects in file names (: * ? " < > |) are not stripped; Save all to folder then fails on Windows with the existing notice.
- Word-state queue rows ("N% larger", "Already small, kept as is", errors) wrap to three lines; not yet visually checked.

## Minors logged during task reviews

Several were fixed later (Task 11 polish and the final fix wave: Download all errors, stale compare, re-encode on rename or unchanged goal, quality wording, undo, roving queue, click tracking, tauri dev command, handover guard, the HEIC sample, presets across tabs, samples out of the old site). The rest are open.

- Task 4: minor (deferred): unit tests run server-compiled runes; switch vitest to client compile (dynamicCompileOptions generate:'client' + resolve.conditions browser) — all 23 pass that way
- Task 4: minor (deferred): setGoal/setFormat re-encode batch when value unchanged
- Task 4: minor (deferred): `sequential` toggle triggers re-encode though numbering is derived
- Task 4: minor (deferred): importHandover doesn't clear goal when goal fields change without a goal
- Task 4: minor (deferred): destroy() doesn't make later calls no-ops
- Task 4: minor (deferred): `optimise` now tracked on every auto re-run (analytics meaning change)
- Task 4: minor (deferred): no test for addFiles mid-run / processing stays true across stale completion
- Task 4: minor (deferred): bogus saved goal shows 'web' pill while numbers come from saved/defaults (corrupt storage only); could fall back to goal null
- Task 4: minor (deferred): persist.loadSettings still copies null/invalid values for other callers (session guards itself)
- Task 5: minor (deferred): loadSamples base join assumes trailing slash; licence test only checks filename presence; error omits HTTP status; lake-autumn 1.85MB near cap
- Task 6: minor (deferred): contrast table misses some component pairs (compare handle icon, status dot, border.control on selected/clear, link on hover); derive pairs from component tokens
- Task 6: minor (deferred): tokens-css.mjs has no cycle guard (test resolver has one)
- Task 6: minor (deferred): impeccable hook flagged cramped padding + repeated text in design/comps (reference comps) — re-check on real UI in Tasks 7/9 and Task 11 audit
- Task 6b: minor (deferred): applyPreset sets formatChosen even when unchanged (stale kept rows); importHandover can reset the flag without re-run
- Task 5b: minor (deferred): PRODUCT.md:77 and design/comps/*.html still reference portrait.jpg (comps would need a JPG thumbnail since browsers can't show HEIC)
- Task 6b: minor (deferred): kept rows keep stale compressed/copied/resized flags; no tests for uppercase/no-extension/heif/tiff/bmp/gif
- Task 7: minor (deferred): document drop listener can steal drops from other file inputs (skip input[type=file] / [data-scalir-no-drop])
- Task 7: minor (deferred): downloadAll has no error handling/notice
- Task 7: minor (deferred): preset+goal both tracked per pill click; preset values now goal labels
- Task 7: minor (deferred): Task 8 mount().destroy() must call session.destroy() + unmount
- Task 7: minor (deferred): token-purity nits (ch widths, em icon, breakpoints)
- Task 7: minor (deferred): compact ledger hides headers; results state has no heading
- Task 7: minor (deferred): ::backdrop relies on custom-property inheritance; at 375 the dialog Close sits below fold (X at top)
- Task 8: minor (deferred): destroy removes other svelte-* styles (documented via Task 10)
- Task 8: minor (deferred): no-bytes test misses PATCH/blob bodies; Task 10 must exclude full-app tab
- Task 8: minor (deferred): throwing svelteMount leaves count/session behind
- Task 9: minor (deferred → Task 11 copy pass): "Quality used" shows floor tier name; relabel "Lowest quality allowed: Good (60)"
- Task 9: minor (deferred → Task 11): Clear queue has no undo (inline "Queue cleared. Undo")
- Task 9: minor (deferred → Task 11): queue rows each a Tab stop; roving tabindex + aria-current
- Task 9: minor (deferred → Task 11): main-app never calls initClickTracking (data-track events silent on app); compare-opened fires on every arrow move
- Task 9: minor (deferred → Task 11): tauri.conf devUrl/beforeDevCommand serve old landing; point dev at vite.config.app.ts
- Task 9: minor (deferred): CompareView facts can be stale for repeated kept-original results
- Task 10: minor (deferred → Task 11): pending-handover guard against double click / late timeout notice
- Task 10: minor (deferred): timed-out tab left open; persist/showFullApp accept truthy non-booleans; opener not nulled when not allowed
- Task 10: minor (deferred): validator accepts maxBytes>0 while session needs maxMB>=0.1 (field silently skipped on apply); old Tool.svelte loads presets unvalidated (old site, untouched)
- Task 11a: minor (deferred → Plan 2): embed download-zip/save-folder/preset fire only via host data-track click tracking, not mount({track})
- Task 11a: minor (deferred): DESIGN.md pane title 20px vs comps 16px (build follows comps; documenter to reconcile); VITE_FREE_LIMIT in docs but unused; touch tested only in emulation; tauri dev not run
- Task 11a: minor (deferred): touch only emulated; Open full app pending state not announced to screen readers; pane title 16 vs 20 open
- Task 11b: minor (deferred): word-state queue rows (larger/kept/error) wrap to 3 lines — not shot; visual check
