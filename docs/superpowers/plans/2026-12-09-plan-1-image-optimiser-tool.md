# Plan 1 of 3: the image optimiser tool (embed, full app, app.scalir.org)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the tool into `apps/image-optimiser/`, give it the simpler embed UI and the three-pane full app from the design, build it as an embed bundle with a `mount()` contract, and make its standalone build the full app for app.scalir.org with file handover from scalir.org.

**Architecture:** A framework-free-ish session controller (`src/tool/session.svelte.ts`, Svelte runes) owns queue, settings, runs and presets; two Svelte front ends sit on it: `EmbedTool.svelte` (the section) and `FullApp.svelte` (app.scalir.org, desktop, self-host). `src/embed.ts` exposes `mount(el, options)` and is built by its own Vite config into `dist-embed/`. Handover between scalir.org and app.scalir.org is `window.open` plus `postMessage` with origin checks both ways. The old landing site keeps building from the untouched old components until Plan 3 retires it.

**Tech Stack:** Svelte 5 (runes), Vite 8, vitest 4, Playwright (library, already a dev dependency), jSquash WASM codecs, Tauri 2, nginx.

**Spec:** `docs/superpowers/specs/2026-12-09-scalir-on-payload-design.md` (read "The app contract", "Image optimiser: the new UI", "Full mode"). Visual starting point: `docs/superpowers/specs/2026-12-09-mockup/Main.dc.html` (embed) and `App.dc.html` (full app); the design direction itself is set in Task 6 with impeccable and wins over the mock-up where they differ.

**Design method (Shad, 2026-12-09):** every design and layout step uses the `impeccable` skill (`~/.claude/skills/impeccable/SKILL.md`: run its `context` setup, read `reference/craft-floor.md` before any UI edit) and applies Shad Digital's UI/UX learnings, Notion "Wave 4: UI/UX foundations (Dec 2026)" (https://app.notion.com/p/42c1bc2e6390818d83bde059d4456d62). The rules from that page that bear on this plan are copied into Global Constraints below.

**Plans 2 and 3** (the Payload site; content, screenshots and switchover) are written after this plan lands. They consume this plan's `dist-embed/` and `mount()` contract.

## Global Constraints

- The engine (`src/core/*`) is unchanged; the only addition there is `src/core/goals.ts`.
- No new npm dependencies. Browser tests use the installed `playwright` library driven from vitest.
- The old landing build (`npm run build`, `npm run build:seo`, `Dockerfile.landing`) must still produce today's site, unchanged, until Plan 3. Do not edit `src/App.svelte`, `src/main.ts`, `index.html`, `src/lib/Tool.svelte`, `src/lib/Compare.svelte` or the page components in `src/lib/`.
- New UI copy: British English, sentence case, no em dashes.
- localStorage keys `scalir:settings:v1` and `scalir:presets:v1` keep their shape; new `UiOpts` fields only ever get defaults (persist.ts already merges over defaults).
- Analytics event names kept: `images-added`, `optimise`, `optimise-single`, `compare-opened`, `download-zip`, `save-folder`, `preset`. New: `goal`, `format`, `open-full-app`, `sample-photos`.
- Goals (exact values, all `resizeMode: 'longest'`):

  | id | label | maxDim | maxMB | outputFormat | qualityFloor | allowWebp |
  |---|---|---|---|---|---|---|
  | `web` | Website | 1920 | 1 | `webp` | 60 | true |
  | `email` | Email | 1600 | 1 | `jpeg` | 60 | false |
  | `social` | Social | 1080 | 0.5 | `jpeg` | 60 | false |
  | `tiny` | Smallest | 1000 | 0.5 | `webp` | 55 | true |
  | `best` | Best quality | 3000 | 3 | `auto` | 75 | true |

- Quality levels: Good = 60, Better = 70, Best = 80. Floor to level: `>= 80` Best, `>= 70` Better, else Good.
- Donate link: `https://www.paypal.com/ncp/payment/5ZZUTJ98X9E78`, opens in a new tab, `rel="noreferrer"`.
- Full app origin default `https://app.scalir.org`; origins allowed to hand files over default `https://scalir.org`, `https://scalir.shad.digital`. Both overridable at build time: `VITE_FULL_APP_URL`, `VITE_HANDOVER_ORIGINS` (comma-separated).
- Embed bundle base path `/apps/image-optimiser/` (override `EMBED_BASE`).
- Every animation is off under `prefers-reduced-motion: reduce`.
- Nothing the tool does sends image bytes over the network.

From the Wave 4 UI/UX learnings:
- WCAG 2.2 AA: text contrast 4.5:1 (3:1 for large text and control boundaries), targets at least 24×24 px (44×44 for the main touch controls), visible focus that sticky bars never cover, a label on every input, an accessible name on every icon-only button and link.
- Motion runs from duration tokens; `prefers-reduced-motion: reduce` sets them to 0 globally.
- Body text at least 16 px, line height about 1.5, prose 50 to 75 characters a line.
- Design tokens in the W3C Design Tokens format, three tiers: primitives (`color.cyan.400`), semantic (`action.primary`, `text.muted`, `surface.panel`), component (`button.primary.bg`). Components read semantic or component tokens only; the CSS variables are generated from the token file.
- Progressive disclosure: the core controls first; everything else behind Fine-tune or in the full app.
- Microcopy in the visitor's words; every error says what went wrong and how to fix it.
- No AI-default look: no purple gradients, bento grids, fake dashboards or default Inter; real content (the sample photos, real numbers) over filler.
- Loading states match the final layout (the server shell, skeleton rows), never a spinner that shifts the page.

From Scalir's earlier work (notes from v1.3):
- Today's site scores 100/100/100/100 on Lighthouse, mobile and desktop, every page (v1.3.10). app.scalir.org must score 100 on accessibility, best practices and SEO (SEO here meaning valid noindex and canonical), and its performance is measured and reported; Plan 2 holds the site pages to 100.
- `src/app.css` is global and unscoped (`.section`, `.grid`, `.card`, `.wrap`, `.cta`): new components use prefixed class names (`sc-…`) and never reuse those.
- Browser tests need PNG fixtures of at least 8×8 (jSquash rejects 1×1), and stub `window.umami` with `page.addInitScript` to see analytics calls (the real script is host-gated and never loads on localhost).
- Ordering and numbering use the queue index, never the worker id.

## Review Focus

1. A drop mixing images and other files (a PDF with JPGs): the images run, the notice reads "1 non-image file ignored.", nothing throws. Test in Task 4.
2. Changing goal or format while a batch is running: the running batch is cancelled and one fresh run starts with the new settings; no row shows a result from the old settings. Test in Task 4.
3. A landing page (`persist: false`) must never overwrite the home page's saved settings or presets, even after the visitor changes goal, format and fine-tune values. Test in Task 4.
4. Fine-tune fields typed empty, `0` or negative: the last valid value is kept (maxDim at least 1, maxMB at least 0.1), and no run starts with an invalid value. Test in Task 4.
5. "Open full app" when the browser blocks the new tab, or app.scalir.org never says ready: within 10 s the embed falls back to the plain link and shows "Your files stay here. Add them again in the full app.". Test in Task 10.

---

### Task 1: Move the tool into `apps/image-optimiser/`

**Files:**
- Move (git mv): everything at the repo root except `.git`, `.github`, `docs`, `scalir-image-optimiser/` (untracked, leave it), `LICENSE`, `README.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`, `ROADMAP.md`, `CHANGELOG.md` → `apps/image-optimiser/`
- Modify: `.github/workflows/ci.yml`, `.github/workflows/release.yml` (`defaults.run.working-directory: apps/image-optimiser`; `rust-cache` `workspaces: apps/image-optimiser/src-tauri`; `tauri-action` `projectPath: apps/image-optimiser`; artifact `path:` globs prefixed), `docker-compose.yml` (moves with the app; build contexts stay `.`), `Launch Optimiser (WSL).cmd` and `run-wsl.sh` (moved; fix any repo-root path inside), `apps/image-optimiser/scripts/sync-version.mjs` (if it touches root files such as `CHANGELOG.md`, point it at `../../`), root `README.md` (Quick start: `cd apps/image-optimiser`; Docker section paths)

- [ ] **Step 1: Move with git so history follows**

Run: `git mv <each path> apps/image-optimiser/` for the list above.
Expected: `git status` shows only renames.

- [ ] **Step 2: Fix workflow, script and doc paths** (files above).

- [ ] **Step 3: Verify the tool and the old site still build and test from the new place**

Run: `cd apps/image-optimiser && npm ci && npm test && npm run build && npm run build:app`
Expected: all tests pass; `dist/index.html` and `dist-app/index.html` exist.

- [ ] **Step 4: Verify both Docker images build**

Run: `cd apps/image-optimiser && docker build -t scalir-tool-test . && docker build -f Dockerfile.landing -t scalir-landing-test .`
Expected: both succeed. Then `docker rmi scalir-tool-test scalir-landing-test`.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: move the image optimiser into apps/image-optimiser"
```

All later paths in this plan are relative to `apps/image-optimiser/`.

---

### Task 2: Goals

**Files:**
- Create: `src/core/goals.ts`
- Modify: `src/lib/persist.ts` (add `goal` to `UiOpts`, default `null`; add `hasSavedSettings()`)
- Test: `test/goals.test.ts`, `test/persist.test.ts` (extend)

**Interfaces:**
- Produces:
  - `type GoalId = 'web' | 'email' | 'social' | 'tiny' | 'best'`
  - `interface Goal { id: GoalId; label: string; settings: Pick<UiOpts, 'resizeMode'|'maxDim'|'maxMB'|'outputFormat'|'qualityFloor'|'allowWebp'> }`
  - `const GOALS: readonly Goal[]` (table in Global Constraints, in that order)
  - `goalById(id: string): Goal | undefined`
  - `type QualityLevel = 'good' | 'better' | 'best'`; `QUALITY_FLOOR: Record<QualityLevel, number>`; `qualityLevelOf(floor: number): QualityLevel`
  - `describeSettings(o: Pick<UiOpts,'maxDim'|'maxMB'|'outputFormat'|'resizeMode'>): string`
  - `UiOpts.goal: GoalId | null`; `hasSavedSettings(): boolean`

- [ ] **Step 1: Write the failing tests**

```ts
test('GOALS match the design', () => {
  expect(GOALS.map((g) => g.id)).toEqual(['web', 'email', 'social', 'tiny', 'best']);
  expect(goalById('social')!.settings).toEqual({ resizeMode: 'longest', maxDim: 1080, maxMB: 0.5, outputFormat: 'jpeg', qualityFloor: 60, allowWebp: false });
  expect(goalById('best')!.settings.maxDim).toBe(3000);
  expect(goalById('nope')).toBeUndefined();
});
test('quality levels', () => {
  expect(QUALITY_FLOOR).toEqual({ good: 60, better: 70, best: 80 });
  expect([55, 60, 69, 70, 75, 80, 95].map(qualityLevelOf)).toEqual(['good', 'good', 'good', 'better', 'better', 'best', 'best']);
});
test('describeSettings reads as a sentence', () => {
  expect(describeSettings({ resizeMode: 'longest', maxDim: 1920, maxMB: 1, outputFormat: 'webp' })).toBe('Up to 1920 px, under 1 MB each, saved as WebP.');
  expect(describeSettings({ resizeMode: 'longest', maxDim: NO_RESIZE, maxMB: 0.5, outputFormat: 'auto' })).toBe('Full size, under 0.5 MB each, saved as the best format for each image.');
  expect(describeSettings({ resizeMode: 'longest', maxDim: 1600, maxMB: 1, outputFormat: 'jpeg' })).toBe('Up to 1600 px, under 1 MB each, saved as JPG.');
});
```

In `test/persist.test.ts`: `loadSettings()` with nothing saved has `goal: null`; `hasSavedSettings()` is false, then true after `saveSettings(...)`.

- [ ] **Step 2: Run to see them fail.** Run: `npx vitest run test/goals.test.ts test/persist.test.ts` Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/core/goals.ts` and the persist additions.** Format names: auto "the best format for each image", jpeg "JPG", png "PNG", webp "WebP", avif "AVIF". MB printed with trailing zeros trimmed. Non-`longest` resize modes describe as "Resized" in place of the px phrase.

- [ ] **Step 4: Run to see them pass.** Same command. Expected: PASS, and `npm test` still all green.

- [ ] **Step 5: Commit** `feat(tool): goals and quality levels`

---

### Task 3: Start options and handover helpers

**Files:**
- Create: `src/tool/start.ts`, `src/tool/handover.ts`
- Test: `test/start.test.ts`, `test/handover.test.ts`

**Interfaces:**
- Consumes: `GoalId`, `goalById` (Task 2); `Preset` (`src/core/presets.ts`); `UiOpts`.
- Produces (`start.ts`):
  - `interface StartSettings { goal?: GoalId; format?: OutputFormat }`
  - `readStart(search: string): StartSettings & { handoverFrom?: string }`: ignores unknown goal or format values; `handoverFrom` only when `handover=1` and `from` is present.
  - `fullAppUrl(base: string, start: StartSettings, handover?: { from: string }): string`: query `goal`, `format`, then `handover=1&from=<encoded origin>`.
  - `FULL_APP_URL: string` (from `VITE_FULL_APP_URL`, default `https://app.scalir.org/`); `HANDOVER_ORIGINS: string[]` (from `VITE_HANDOVER_ORIGINS`, default the two in Global Constraints).
- Produces (`handover.ts`):
  - `const HANDOVER_V = 1`
  - `type ReadyMessage = { type: 'scalir:ready'; v: 1 }`
  - `type HandoverMessage = { type: 'scalir:handover'; v: 1; files: File[]; settings: Partial<UiOpts>; presets: Preset[] }`
  - `isAllowedOrigin(origin: string, allowed: readonly string[]): boolean` (exact match only)
  - `isReadyMessage(d: unknown): d is ReadyMessage`; `isHandoverMessage(d: unknown): d is HandoverMessage` (files all `File`, presets an array, `v === 1`)
  - `mergePresets(existing: Preset[], incoming: Preset[]): Preset[]`: keeps `existing` order, appends incoming `origin === 'custom'` presets whose trimmed, lower-cased name is not already present.
  - `sendHandover(opts: { open: (url: string) => Window | null; appUrl: string; fromOrigin: string; payload: Omit<HandoverMessage,'type'|'v'>; timeoutMs?: number }): Promise<'sent' | 'blocked' | 'timeout'>`
  - `receiveHandover(opts: { opener: Window | null; from: string; allowed: readonly string[]; onData: (m: HandoverMessage) => void }): () => void`: returns cleanup; does nothing when `from` is not allowed or there is no opener; posts `ReadyMessage` to `from`; accepts one message whose `origin === from` and `source === opener`.

- [ ] **Step 1: Write the failing tests** for the pure functions:

```ts
test('readStart keeps only known values', () => {
  expect(readStart('?goal=email&format=png')).toEqual({ goal: 'email', format: 'png' });
  expect(readStart('?goal=evil&format=gif')).toEqual({});
  expect(readStart('?goal=web&handover=1&from=https%3A%2F%2Fscalir.org')).toEqual({ goal: 'web', handoverFrom: 'https://scalir.org' });
  expect(readStart('?from=https%3A%2F%2Fscalir.org')).toEqual({});
});
test('fullAppUrl', () => {
  expect(fullAppUrl('https://app.scalir.org/', { goal: 'web', format: 'webp' })).toBe('https://app.scalir.org/?goal=web&format=webp');
  expect(fullAppUrl('https://app.scalir.org/', { goal: 'web' }, { from: 'https://scalir.org' })).toBe('https://app.scalir.org/?goal=web&handover=1&from=https%3A%2F%2Fscalir.org');
});
test('origins match exactly', () => {
  const allowed = ['https://scalir.org'];
  expect(isAllowedOrigin('https://scalir.org', allowed)).toBe(true);
  expect(isAllowedOrigin('https://scalir.org.evil.com', allowed)).toBe(false);
  expect(isAllowedOrigin('http://scalir.org', allowed)).toBe(false);
});
test('message guards', () => {
  const f = new File([new Uint8Array([1])], 'a.jpg');
  expect(isHandoverMessage({ type: 'scalir:handover', v: 1, files: [f], settings: {}, presets: [] })).toBe(true);
  expect(isHandoverMessage({ type: 'scalir:handover', v: 1, files: ['a.jpg'], settings: {}, presets: [] })).toBe(false);
  expect(isHandoverMessage({ type: 'scalir:handover', v: 2, files: [], settings: {}, presets: [] })).toBe(false);
});
test('mergePresets adds only new custom presets by name', () => {
  const mine = [{ id: 'c1', name: 'Shop', origin: 'custom' }] as Preset[];
  const theirs = [{ id: 'x', name: ' shop ', origin: 'custom' }, { id: 'y', name: 'Blog', origin: 'custom' }, { id: 'web', name: 'Web', origin: 'builtin' }] as Preset[];
  expect(mergePresets(mine, theirs).map((p) => p.id)).toEqual(['c1', 'y']);
});
```

`sendHandover` and `receiveHandover` are exercised in the browser in Task 9.

- [ ] **Step 2: Run to see them fail.** `npx vitest run test/start.test.ts test/handover.test.ts` Expected: FAIL.
- [ ] **Step 3: Implement both files.** `sendHandover`: open the URL; `null` → `'blocked'`; listen for a `ReadyMessage` from the app URL's origin and from the opened window; then `postMessage({type, v, ...payload}, appOrigin)` → `'sent'`; nothing within `timeoutMs` (default 10000) → `'timeout'`.
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(tool): start settings and handover protocol`

---

### Task 4: The session controller

**Files:**
- Create: `src/tool/session.svelte.ts`
- Modify: `vitest.config.ts` (add the `svelte()` plugin so `.svelte.ts` runes compile in tests, and `exclude: ['test/e2e/**']` so `npm test` stays Node-only)
- Test: `test/session.test.ts`

**Interfaces:**
- Consumes: `WorkerPool`/`PoolJob` shape (`src/lib/workerPool.ts`), `persist.ts`, `goals.ts`, `naming.ts` (`withSequenceNumber`), `SUPPORTED_EXT`/`extOf` (`src/core/rules.ts`), `PRESETS`.
- Produces:

```ts
export interface PoolLike { submit(job: PoolJob): Promise<OptimiseResult | null>; terminate(): void }
export interface SessionDeps {
  createPool: () => PoolLike;          // real: () => new WorkerPool(defaultPoolSize())
  persist: boolean;                    // false on landing pages
  start?: StartSettings;               // from the section or the URL
  track: (event: string, data?: Record<string, unknown>) => void;
  rerunDelayMs?: number;               // default 300, for fine-tune typing
}
export interface Totals { before: number; after: number; savedPct: number; done: number; count: number }
export interface Session {
  readonly opts: UiOpts; readonly queue: { name: string; bytes: Uint8Array; size: number }[];
  readonly results: (OptimiseResult | undefined)[]; readonly processing: boolean;
  readonly notice: string; readonly totals: Totals; readonly customPresets: Preset[];
  addFiles(files: File[]): Promise<void>;      // filters non-images, then runs
  setGoal(id: GoalId): void;                   // applies goal settings, re-runs now
  setFormat(f: OutputFormat): void;            // re-runs now
  update(patch: Partial<UiOpts>): void;        // validates, clears goal if a goal field changed, re-runs after rerunDelayMs
  run(): Promise<void>; cancel(): void; reset(): void;
  commitOne(i: number, r: OptimiseResult): void;   // per-image quality from compare
  applyPreset(p: Preset): void; savePreset(name: string, blurb: string): void; deletePreset(id: string): void;
  importHandover(m: { files: File[]; settings: Partial<UiOpts>; presets: Preset[] }): Promise<void>;
  destroy(): void;
}
export function createSession(deps: SessionDeps): Session
```

Starting settings: `start.goal`/`start.format` win; otherwise saved settings when `persist && hasSavedSettings()`; otherwise goal `web`. Logic for runs, cancel, sequential numbering and notices moves from `src/lib/Tool.svelte` (lines 106-256), which stays as it is for the old site.

- [ ] **Step 1: Write the failing tests** with a fake pool (pattern: `test/workerPool.test.ts`) and `vi.useFakeTimers()`, localStorage stubbed with an in-memory `Storage`:

```ts
test('new visitor starts on Website', ...)                // opts.goal === 'web', opts.maxDim === 1920
test('start settings win over saved ones', ...)           // saved maxDim 500; start {goal:'email'} → maxDim 1600, outputFormat 'jpeg'
test('adding files runs them without a button', ...)      // addFiles([jpg, png]) → pool.submit called twice; totals.done === 2
test('non-images are ignored with a notice', ...)         // [jpg, pdf] → one submit; notice === '1 non-image file ignored.'
test('changing goal mid-run cancels and re-runs once', ...)// slow pool; setGoal('social') during run → first pool terminated; exactly one new run; every result submitted with maxDim 1080
test('fine-tune re-runs after a pause', ...)              // update({maxDim: 1200}) twice within 300 ms → one re-run after 300 ms; opts.goal === null
test('invalid fine-tune values are kept at the last valid one', ...) // update({maxDim: 0}), ({maxMB: -1}), ({maxMB: NaN}) → maxDim/maxMB unchanged, no run
test('persist false never writes storage', ...)           // setGoal, setFormat, update, savePreset → storage.setItem never called
test('persist true saves settings', ...)                  // setGoal('tiny') → saved settings goal 'tiny'
test('totals', ...)                                       // two results 1000→200 and 3000→800 bytes → before 4000, after 1000, savedPct 75
test('importHandover merges presets and runs the files', ...)
test('goal and format changes are tracked', ...)          // track called with ('goal', {goal:'email'}) and ('format', {format:'png'})
```

- [ ] **Step 2: Run to see them fail.** `npx vitest run test/session.test.ts` Expected: FAIL.
- [ ] **Step 3: Implement `createSession`** with `$state`/`$derived` in a `.svelte.ts` module.
- [ ] **Step 4: Run to see them pass,** then `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** `feat(tool): session controller with auto-run and goals`

---

### Task 5: Sample photos

**Files:**
- Create: `public/samples/` (four files), `samples/LICENCES.md`, `src/tool/samples.ts`
- Test: `test/samples.test.ts`

**Interfaces:**
- Produces: `SAMPLES: readonly { file: string; name: string }[]`; `loadSamples(base: string, fetchFn = fetch): Promise<File[]>`.

- [ ] **Step 1:** Choose three Pexels photos (free licence) beside `scripts/assets/compression-demo-autumn-lake.jpg`: a large landscape JPG, a product-style PNG with transparency, and a portrait converted to HEIC (`heif-enc` or an iPhone original if Shad has one). Record each file's Pexels URL, photographer and "Pexels License" in `samples/LICENCES.md`. Keep each under 2 MB.
- [ ] **Step 2: Failing test:** every `SAMPLES` file exists in `public/samples/`, is under 2 MB, and has a line in `LICENCES.md`; `loadSamples('/x/', fakeFetch)` returns four `File`s with the sample names. Run: `npx vitest run test/samples.test.ts` Expected: FAIL.
- [ ] **Step 3: Implement `samples.ts`.**
- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5: Commit** `feat(tool): licensed sample photos`

---

### Task 6: Design direction with impeccable

**Files:**
- Create (repo root, shared with the site in Plan 2): `PRODUCT.md` (impeccable `init`), `DESIGN.md` and its sidecar (impeccable new-work), `design/tokens.json` (W3C Design Tokens, three tiers), `apps/image-optimiser/scripts/tokens-css.mjs` (generates `src/tool/ui/tokens.css` from `design/tokens.json`)
- Test: `test/tokens.test.ts`

**Interfaces:**
- Produces: `design/tokens.json`; generated `src/tool/ui/tokens.css` defining `--sc-*` custom properties on `.scalir-tool` (semantic and component tiers only) and `--sc-duration-*` set to `0ms` inside `@media (prefers-reduced-motion: reduce)`; `npm run tokens` script.

- [ ] **Step 1: Load impeccable and its context.** Run its `context` setup from the repo root. No PRODUCT.md exists, so run `init`: Scalir is a free, open-source, private image optimiser; visitors arrive from search wanting one job done (compress, resize or convert); success is files out, smaller, in under a minute; the brand is the existing dark ground, cyan accent and gradient mark, which stay (this is a refinement of the incumbent identity, not a new world). Record the Wave 4 rules in Global Constraints as product constraints.
- [ ] **Step 2: Set the direction for two surfaces** with impeccable's new-work/`shape` flow: the embed (an Operate surface sitting in a Persuade page: the landing page around it is Plan 2's) and the full app (Operate). Start from the mock-up; choose the type pairing with impeccable's `typeset` reasoning (not default Inter), spacing scale, radii, elevation and motion tokens. Write `DESIGN.md` and `design/tokens.json`.
- [ ] **Step 3: Failing test** `test/tokens.test.ts`: every semantic text/surface pair listed in `DESIGN.md`'s contrast table meets 4.5:1 (3:1 for large text and control borders), computed from `design/tokens.json`; the generated CSS contains no primitive-tier variables; `--sc-duration-*` are `0ms` under reduced motion. Run: `npx vitest run test/tokens.test.ts` Expected: FAIL.
- [ ] **Step 4: Implement `tokens-css.mjs`**, run `npm run tokens`, run the test. Expected: PASS.
- [ ] **Step 5: Stop for Shad to approve the direction** (DESIGN.md plus impeccable's comps of the embed and the full app at 375, 768 and 1440 px). Tasks 7 and 9 start only after approval.
- [ ] **Step 6: Commit** `feat(design): Scalir design direction and tokens`

---

### Task 7: The embed UI

**Files:**
- Create: `src/tool/EmbedTool.svelte`, `src/tool/ui/GoalPicker.svelte`, `src/tool/ui/FormatPicker.svelte`, `src/tool/ui/DropZone.svelte`, `src/tool/ui/Results.svelte`, `src/tool/ui/FineTune.svelte`, `src/tool/ui/tokens.css`, `embed-dev.html`, `src/embed-dev.ts`
- Test: covered by Task 8's browser tests

**Interfaces:**
- Consumes: `Session` (Task 4), `GOALS`, `describeSettings`, `QUALITY_FLOOR`, `qualityLevelOf` (Task 2), `loadSamples` (Task 5), `fullAppUrl` (Task 3). The per-image compare reuses `src/lib/Compare.svelte` as is (it takes the row and an encode callback; call `session.commitOne`).
- Produces: `EmbedTool.svelte` props `{ session: Session; showFullApp: boolean; onOpenFullApp: () => void; assetBase: string }`.

Look and layout follow `DESIGN.md` and the tokens from Task 6; copy and structure follow `Main.dc.html`: "What are these images for?", goal pills (`aria-pressed`), the `describeSettings` line, the drop zone ("Drop images anywhere on this page", "They start shrinking the moment they land.", "Choose files", "Choose folder…" where supported, "Try with sample photos", the format list), results (running total "X MB to Y MB", status line, rows with thumbnail, name, sizes, bar, badge, Compare and Download), "Download all (ZIP)", "Save all to folder" where supported, "Add more", the bottom bar ("Save as" segmented formats, "Fine-tune", "0 bytes uploaded", "Open full app"), and the Fine-tune sentences ("Fit within N px on the longest side", "Keep each file under N MB", "Never let quality drop below Good / Better / Best", "Start file names with [prefix], for example …"). Root element `<div class="scalir-tool" id={anchor}>`; every colour, size and duration from the generated `tokens.css` (`--sc-*`), no literal values in components. Drop-anywhere: a `dragover`/`drop` listener on `document` while mounted, removed on destroy. Track `sample-photos` and `open-full-app`. Keep the old buttons' `data-track` attributes (`download-zip`, `save-folder`, `preset` with `data-track-value`) so the site's delegated click tracking still sees them. No `h1` anywhere.

- [ ] **Step 1: Load impeccable** (its `context` setup with `--target src/tool/EmbedTool.svelte`, then `reference/craft-floor.md`).
- [ ] **Step 2:** Build the components; `embed-dev.html` mounts `EmbedTool` for `npm run dev` checks. Add motion with impeccable's `animate` guidance (rows arriving, bars, the counting total), all from duration tokens.
- [ ] **Step 3: Look at it** at 375, 768 and 1440 px (impeccable's verify step: fix what one look shows before looking again).
- [ ] **Step 4: Check it by hand** with `npm run dev` → `/embed-dev.html`: sample photos run, goal change re-runs, Fine-tune works, keyboard reaches every control in order, reduced motion (DevTools rendering emulation) stops the animations.
- [ ] **Step 5: Commit** `feat(tool): embed UI with goals, auto-run and fine-tune`

---

### Task 8: The embed bundle and its `mount()` contract

**Files:**
- Create: `src/embed.ts`, `vite.config.embed.ts`, `vitest.e2e.config.ts`, `test/e2e/serve.ts`, `test/e2e/embed-host.html`, `test/e2e/embed.e2e.test.ts`
- Modify: `package.json` scripts: `"build:embed": "vite build --config vite.config.embed.ts"`, `"test:e2e": "npm run build:embed && npm run build:app && vitest run --config vitest.e2e.config.ts"`; `.github/workflows/ci.yml` (run `npx playwright install --with-deps chromium` and `npm run test:e2e`)

**Interfaces:**
- Consumes: `EmbedTool` (Task 7), `createSession` (Task 4), `sendHandover`, `fullAppUrl`, `FULL_APP_URL` (Task 3).
- Produces (the contract Plan 2's App section calls):

```ts
export interface MountOptions {
  goal?: GoalId; format?: OutputFormat;
  persist?: boolean;            // default false
  showFullApp?: boolean;        // default true
  anchor?: string;              // default 'tool'
  initialFiles?: File[];        // dropped on the server-rendered shell before the bundle loaded
  track?: (event: string, data?: Record<string, unknown>) => void; // default no-op
  fullAppUrl?: string;          // default FULL_APP_URL
}
export function mount(el: HTMLElement, options?: MountOptions): { destroy(): void }
```

`mount` replaces `el`'s children (the shell) with the tool. `vite.config.embed.ts`: `base: process.env.EMBED_BASE ?? '/apps/image-optimiser/'`, input `src/embed.ts`, `entryFileNames: 'embed.js'` (unhashed), other chunks and assets hashed under `assets/`, `svelte({ compilerOptions: { css: 'injected' } })`, `worker.format: 'es'`, `outDir: 'dist-embed'`, no PWA plugin. `test/e2e/serve.ts`: `serve(mounts: Record<string, string>, port: number): Promise<{ origin: string; close(): Promise<void> }>` on `node:http`, serving each URL prefix from a directory with correct MIME types for `.js`, `.wasm`, `.html`, `.css`, `.jpg`, `.png`, `.heic`.

- [ ] **Step 1: Write the failing browser tests** (`embed-host.html` contains a shell `div` and calls `mount` from `/apps/image-optimiser/embed.js` with options read from its query string):

```ts
test('mount replaces the shell and never renders an h1', ...)   // shell text gone; .scalir-tool present; no h1 inside it
test('a dropped JPG runs and can be downloaded', ...)            // setInputFiles on the file input → a row with "% smaller" within 20 s; "Download all (ZIP)" enabled
test('starts on the page goal and format', ...)                  // ?goal=email&format=jpeg → Email pressed, JPG pressed
test('sample photos run', ...)                                   // click "Try with sample photos" → 4 rows done within 30 s
test('initialFiles are processed on mount', ...)
test('persist false leaves localStorage untouched', ...)         // after goal and format changes, localStorage has no scalir:* keys
test('Open full app without files links with goal and format', ...) // href === `${fullAppUrl}?goal=web&format=webp`
test('no request carries image bytes', ...)                      // page.on('request'): every POST/PUT body empty; no request to another origin
```

- [ ] **Step 2: Run to see them fail.** `npm run test:e2e` Expected: FAIL.
- [ ] **Step 3: Implement `src/embed.ts`, the configs and `serve.ts`.**
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Check the bundle loads nothing from outside its base:** `grep -r "https://" dist-embed/*.js | grep -v "app.scalir.org\|scalir.org\|paypal.com"` Expected: no output.
- [ ] **Step 6: Commit** `feat(tool): embed bundle with mount() contract`

---

### Task 9: The full app (app.scalir.org, desktop, self-host)

**Files:**
- Create: `src/tool/FullApp.svelte`, `src/tool/full/TopBar.svelte`, `src/tool/full/QueuePane.svelte`, `src/tool/full/ComparePane.svelte`, `src/tool/full/SettingsPane.svelte`
- Modify: `src/AppStandalone.svelte` (render `FullApp` in place of `Tool`; keep the Tauri updater banner), `src/main-app.ts` (create the session with `persist: true`, `start: readStart(location.search)`), `app.html` (`<meta name="robots" content="noindex">`, `<link rel="canonical" href="https://scalir.org/">`, title "Scalir app: bulk image optimiser")
- Test: `test/e2e/full-app.e2e.test.ts`

**Interfaces:**
- Consumes: `Session`, `GOALS`, `QUALITY_FLOOR`, `readStart`.
- Produces: `FullApp.svelte` props `{ session: Session }`.

Look and layout follow `DESIGN.md` and the tokens (Task 6), as an Operate surface; copy and structure follow `App.dc.html`. Load impeccable first (`context --target src/tool/FullApp.svelte`, then `reference/craft-floor.md`) and look at it at 375, 768 and 1440 px before Step 4. Top bar: brand linking to `https://scalir.org` ("Back to scalir.org" label), tool switch (Images pressed; "PDFs (soon)" disabled), totals ("N images, X MB to Y MB, 0 bytes uploaded"), **Donate** (link in Global Constraints) directly left of **Download all (ZIP)**. Queue pane: thumbnails, sizes, saving; selecting a row shows it. Compare pane: before/after with a divider moved by pointer and by an `input type=range` (label "Move the before and after divider"), dimensions, size, quality used, "Adjust quality" (today's per-image re-encode, then `session.commitOne`). Settings pane groups, each a button with `aria-expanded` and a one-line summary when closed: "What they are for" (goals), "Size" (Longest side, Width, Height, Percent, Keep size; sentences as in the mock-up; max MB), "Format and quality" (Save as, Never below, "Switch to WebP when it is clearly smaller"), "File names" (prefix, new name, suffix, lower case, web-safe names, number them, live example), "My presets" (built-ins, saved ones, save, delete). Panes stack on narrow screens.

- [ ] **Step 1: Write the failing browser tests** against `dist-app/` served by `serve.ts`:

```ts
test('app.scalir.org is noindex with a canonical to scalir.org', ...)
test('starts from the URL', ...)                         // ?goal=social&format=png → Social pressed; PNG selected
test('Donate sits next to Download all and opens PayPal', ...) // Donate's next sibling is "Download all (ZIP)"; href is the PayPal link; target _blank
test('settings groups open and close with the keyboard', ...)
test('choosing a queue item shows it in compare', ...)
test('the divider moves with the range input', ...)
test('saved presets survive a reload', ...)
```

- [ ] **Step 2: Run to see them fail.** `npm run test:e2e` Expected: FAIL.
- [ ] **Step 3: Implement the components and wire `AppStandalone`.**
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Desktop check:** `npm run tauri dev` on Linux (WSLg) opens the full app; the updater banner code path is unchanged.
- [ ] **Step 6: Commit** `feat(tool): three-pane full app with Donate`

---

### Task 10: Handover from scalir.org to app.scalir.org

**Files:**
- Modify: `src/embed.ts` (Open full app with files → `sendHandover`; fallback), `src/main-app.ts` (`receiveHandover` when `readStart` gives `handoverFrom`, then `session.importHandover`), `src/tool/EmbedTool.svelte` (fallback notice)
- Test: `test/e2e/handover.e2e.test.ts`

**Interfaces:**
- Consumes: `sendHandover`, `receiveHandover`, `HANDOVER_ORIGINS`, `fullAppUrl` (Task 3); `session.importHandover` (Task 4).

Open full app with files: `sendHandover({ open: (u) => window.open(u, '_blank'), appUrl: fullAppUrl(base, start, { from: location.origin }), fromOrigin: location.origin, payload: { files, settings, presets } })`. `'blocked'` or `'timeout'` → show "Your files stay here. Add them again in the full app." and open the plain link (`fullAppUrl(base, start)`) as an ordinary link the visitor can click. The test serves the embed host on `http://localhost:<p1>` and the app on `http://127.0.0.1:<p2>` (two origins), built with `VITE_FULL_APP_URL=http://127.0.0.1:<p2>/` and `VITE_HANDOVER_ORIGINS=http://localhost:<p1>`.

- [ ] **Step 1: Write the failing browser tests:**

```ts
test('files, settings and presets reach the full app', ...)   // add 2 files, goal Email, save preset "Shop"; click Open full app → new page has 2 rows done, Email pressed, "Shop" in My presets
test('a message from another origin is ignored', ...)          // a third origin posts a HandoverMessage to the app → no rows
test('an origin outside the list gets nothing', ...)           // open app with from=http://evil.localhost → no ready message posted (spy on postMessage)
test('blocked new tab falls back to the link', ...)            // stub window.open → null; notice text shown; link href has goal and format
test('no answer in 10 s falls back to the link', ...)          // app URL that never says ready; fake the clock or set timeoutMs via a test hook
```

- [ ] **Step 2: Run to see them fail.** `npm run test:e2e` Expected: FAIL.
- [ ] **Step 3: Implement the wiring.**
- [ ] **Step 4: Run to see them pass.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(tool): hand files over to the full app`

---

### Task 11: Builds, docs and wrap-up

**Files:**
- Modify: `apps/image-optimiser/README.md` (project layout: `src/tool/`, `build:embed`, `test:e2e`, the mount contract, app.scalir.org), root `README.md` (repo layout: `apps/`, `site/` coming in Plan 2), `CHANGELOG.md` (Unreleased: new embed UI, full app, handover, goals), `Dockerfile` (tool-only image unchanged in shape; confirm it serves the new full app)

- [ ] **Step 1: Run everything**

Run: `cd apps/image-optimiser && npm test && npm run check && npm run build && npm run build:app && npm run build:embed && npm run test:e2e && docker build -t scalir-tool-test . && docker run --rm -d -p 8089:80 --name scalir-tool-test scalir-tool-test`
Expected: all green; `http://localhost:8089/` shows the full app with `noindex`. Then `docker stop scalir-tool-test && docker rmi scalir-tool-test`.

- [ ] **Step 2: Old site unchanged:** `npm run build:seo` passes its own smoke checks (titles, canonicals, h1s, preset formats on landing pages).
- [ ] **Step 3: Design review with impeccable:** run its `critique` and `audit` on the embed (`embed-dev.html`) and the full app (`dist-app`), fix what they find, then dispatch the `impeccable-finish-reviewer` agent against `DESIGN.md` and fix its material findings. Then the `impeccable-documenter` agent updates `DESIGN.md` from what shipped.
- [ ] **Step 4: Lighthouse on the full app:** serve `dist-app` (`npm run preview:app -- --port 4320`, started in the background) and run `npx --yes lighthouse http://localhost:4320/ --only-categories=performance,accessibility,best-practices,seo --chrome-flags="--headless=new --no-sandbox"` with `CHROME_PATH` set to Playwright's Chromium, mobile then `--preset=desktop`. Expected: accessibility 100, best practices 100; report performance. Remove any `C:*` folders Lighthouse leaves in the working directory.
- [ ] **Step 5: `/code-review`** on the branch's changes; fix what it finds. **`/security-review`** too (cross-origin messaging, file handling); fix what it finds.
- [ ] **Step 6: Commit** `docs: tool layout, embed contract and full app`
- [ ] **Step 7: Stop for Shad's review** before Plan 2. Clean up: stop any `vite`/`vite preview`/`tauri dev` processes and Playwright browsers started, by PID or port; `docker ps` clear.
