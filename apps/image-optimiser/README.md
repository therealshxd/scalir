# Scalir image optimiser

The in-browser bulk image optimiser behind scalir.org. Every codec (MozJPEG, libwebp, libpng,
AVIF, libheif) runs as WebAssembly in worker threads on the visitor's device: nothing is uploaded.

One engine, three front ends:

| Front end | Where it runs | Built by | Output |
|---|---|---|---|
| **Embed** | The tool section at the top of every scalir.org landing page (the website, in its own repository) | `npm run build:embed` | `dist-embed/` |
| **Full app** | app.scalir.org, the desktop app (Tauri) and the self-host Docker image | `npm run build:app` | `dist-app/` |
| Old landing site | Today's scalir.org, kept unchanged until Plan 3 replaces it | `npm run build` / `build:seo` | `dist/` |

Design: `DESIGN.md` and `PRODUCT.md` at the repo root, tokens in `design/tokens.json`.

## Layout

```
src/core/              the engine: resize, compress, convert, naming, EXIF (framework-free, unchanged)
  goals.ts             the five goals (Website, Email, Social, Smallest, Best quality) and quality levels
src/tool/              the new tool (embed and full app)
  session.svelte.ts    the session: queue, settings, runs, cancel, notices, presets
  EmbedTool.svelte     the embed's UI
  FullApp.svelte       the full app's UI: top bar, queue, compare and settings panes
  ui/                  parts shared by both (goal pills, format control, drop zone, ledger rows,
                       compare frame, icons), plus tokens.css (generated) and tool.css
  full/                full-app panes (TopBar, QueuePane, ComparePane, CompareView, SettingsPane …)
  start.ts             start settings from the URL or the page, FULL_APP_URL, HANDOVER_ORIGINS
  fullapp.ts           "Launch full app" from the embed (plain link, or the handover with files)
  handover.ts          the tab-to-tab handover protocol (postMessage, origin checks)
  presets.ts           preset validation (storage is shared with older builds)
  files.ts drop.svelte.ts notice.svelte.ts samples.ts   files in and out, page-wide drop, notices, samples
src/embed.ts           the embed bundle's entry: mount(el, options)
src/main-app.ts        the full app's entry (with AppStandalone.svelte and app.html)
src/embed-dev.ts       embed-dev.html: the embed on a stand-in landing page, for `npm run dev:embed`
src/lib/               the old site's pages and tool, plus shared helpers (persist, workerPool, analytics)
src-tauri/             the desktop app (Tauri 2); it ships dist-app
samples/               four licensed sample photos and their licences (LICENCES.md); the app and
                       embed builds ship them as samples/, the old landing build never does
scripts/tokens-css.mjs generates src/tool/ui/tokens.css from design/tokens.json
test/                  unit tests (vitest, Node)
test/e2e/              browser tests (Playwright's Chromium driven from vitest)
```

## Commands

```bash
npm install
npm run dev          # old site at http://localhost:5173
npm run dev:embed    # the embed on a stand-in page: http://localhost:5173/apps/image-optimiser/embed-dev.html
npm run dev:app      # the full app at http://localhost:1420 (what `tauri dev` opens)
npm run build:app    # full app → dist-app/ (app.html is renamed index.html)
npm run preview:app  # serve dist-app
npm run build:embed  # embed bundle → dist-embed/ (base /apps/image-optimiser/, override EMBED_BASE)
npm run build        # old landing site → dist/
npm run build:seo    # old site plus prerender, with smoke checks on every page
npm run tokens       # design/tokens.json → src/tool/ui/tokens.css (never edit tokens.css by hand)
npm test             # unit tests
npm run check        # svelte-check
npm run test:e2e     # builds test copies into dist-e2e/, then runs the browser tests
npm run tauri dev    # desktop app in dev (needs the Rust toolchain)
```

`test:e2e` needs Playwright's Chromium once: `npx playwright install chromium`. It serves the
embed on `http://localhost:4401` and the full app on `http://127.0.0.1:4402` (fixed ports, so the
two origins can hand over), builds the test copies with `VITE_FULL_APP_URL=http://127.0.0.1:4402/`
and `VITE_HANDOVER_ORIGINS=http://localhost:4401`, and runs one file at a time. The production
builds keep the defaults below.

## How the tool behaves

- **Dropping files starts the batch.** There is no Optimise button. Changing the goal or format
  cancels the running batch and runs again; fine-tune edits run again after a short pause.
- **Goals** set size, file-size cap, format and the lowest quality allowed (Good 60, Better 70,
  Best 80). Fine-tune and the full app's settings change the rest.
- **Keep the original.** When a goal's format would make an image that was not resized bigger, or
  no smaller, the original is kept ("Already small, kept as is"), for web-friendly originals (JPG,
  PNG, WebP, AVIF). A format the visitor picked themselves always stands and is flagged as larger.
- **Per-image quality.** Compare an image, choose its own quality and use it; the others stay as
  they are. The full app's compare facts show the exact quality only when it is known; after a
  size search they show the lowest quality allowed.
- **Clear the queue** in the full app asks first, in a small dialog (Cancel is the default).
- Settings and presets are saved in `localStorage` (`scalir:settings:v1`, `scalir:presets:v1`) on
  the home page and in the full app; a landing page embed (`persist: false`) never writes them.
- **The converted tally** ("You've converted 3.7 MB of images for free using Scalir!", where the
  old "0 bytes uploaded" line was) is the one thing every embed and the full app keep on the device,
  under `scalir:converted:v1`: the total original size of images converted here, each file counted
  once when its batch ends. It is in no analytics event and not in the hand-over, and nothing shows
  until something has been converted. The embed on scalir.org and the app on app.scalir.org are
  different origins, so each keeps its own total.
- **The sign-up sentence** beside it ("Want more stats? Sign up for an account…") is built but off:
  it only exists in a build given `VITE_SIGNUP_URL`, and the desktop app never shows it. Builds
  without it (the default, the self-host image) do not contain the sentence at all.

## The embed's mount contract

The landing page server-renders a shell (with a real file input, so it works before the bundle
loads), then:

```js
import { mount } from '/apps/image-optimiser/embed.js';

const handle = mount(document.getElementById('tool'), {
  goal: 'email',          // 'web' | 'email' | 'social' | 'tiny' | 'best'; default 'web' (or saved settings when persist)
  format: 'jpeg',         // 'auto' | 'jpeg' | 'png' | 'webp' | 'avif'; default: the goal's format
  settings: { maxDim: 100000, maxMB: 10, qualityFloor: 50 }, // page presets, each optional; maxDim 100000 means full size; null or invalid values are ignored; any that differs from the goal's clears the goal
  persist: false,         // true only on the home page: load and save settings and presets; default false
  showFullApp: true,      // show "Launch full app"; default true
  anchor: 'tool',         // the root element's id, for in-page links; default 'tool'
  initialFiles: [],       // File[] dropped on the shell before the bundle loaded; they run at once
  track: (event, data) => {}, // analytics callback; default none; if it throws, the tool carries on
  fullAppUrl: 'https://app.scalir.org/', // must be an absolute http(s) URL, else the default is used
});

handle.destroy();         // stops the workers, unmounts, removes the drop listeners
```

- Every option is optional, and `null` counts as absent (Payload sends `null` for an empty
  optional field). `persist` and `showFullApp` take only `true` or `false`; anything else (a
  string such as `"false"`, `0`, `1`) is treated as absent.
- The tool replaces the element's children. It never renders an `h1` (the page owns it), scopes all
  CSS under `.scalir-tool` with `sc-` class names, and injects its styles from the JS (no
  stylesheet to link). The last `destroy()` in a document removes the style tags the tool added,
  including any `style[id^="svelte-"]` added while it was mounted; a host page running its own
  Svelte app could lose styles its components added in that time.
- Everything else the bundle needs (chunks, worker, WASM codecs, the font, `samples/`) is served
  from its base path, `/apps/image-optimiser/`.
- Caching: `embed.js` is unhashed, so serve it with a short cache (minutes, or `no-cache` with an
  ETag). `assets/*` are hashed: cache them for a year, `immutable`. Keep the previous deploy's
  hashed chunks on the server for a deploy or two: a page that loaded the old `embed.js` still
  fetches its lazy chunks (the ZIP code, the compare view, the codecs) by their old names.
- Analytics: `track` receives `images-added`, `optimise`, `optimise-single`, `compare-opened`,
  `goal`, `format`, `open-full-app` (with `{ outcome }`) and `sample-photos`. Three buttons carry
  `data-track` attributes instead (`download-zip`, `save-folder`, and `preset` with
  `data-track-value` on the goal pills): they reach analytics only through the page's own click
  delegate, such as `initClickTracking()` in `src/lib/analytics.ts`. No image data is ever sent.

### Content Security Policy for host pages

A page that mounts the embed needs these in its CSP (the bundle served from the page's own origin,
as `/apps/image-optimiser/`):

| What the tool does | Directive it needs |
|---|---|
| Injects its CSS as `<style>` tags (no stylesheet link) | `style-src 'self' 'unsafe-inline'` (or the tags' hashes) |
| Shows thumbnails and the compare view from `blob:` URLs | `img-src 'self' blob:` |
| Downloads results and the ZIP from `blob:` URLs (`<a download>`) | nothing extra |
| Loads its chunks, worker, WASM codecs, font and `samples/` from the same origin | `script-src 'self'`, `worker-src 'self'`, `connect-src 'self'`, `font-src 'self'` |
| Compiles the WASM codecs (in the worker, so also on the worker's response when the header goes with every file) | `script-src 'wasm-unsafe-eval'` (`'unsafe-eval'` is not needed) |

Checked with this policy on every response from the host (plus the page's own inline script):
all four sample photos, HEIC included, run, and a single download and the ZIP both save, with no
violation; without `'wasm-unsafe-eval'` every image fails.

```
default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline';
img-src 'self' blob:; worker-src 'self'; connect-src 'self'; font-src 'self'
```

The handover to the full app needs the page's opener link: no `Cross-Origin-Opener-Policy:
same-origin` on the page (see below). Nothing the tool does sends image bytes over the network,
so `connect-src` never needs another origin.

## The full app (app.scalir.org)

- `app.html` is `noindex` with a canonical to `https://scalir.org/`; the app installs as a PWA and
  works offline. The same `dist-app` is the desktop app and the self-host image.
- It starts from the URL: `?goal=email&format=jpeg`.
- Analytics is host-gated (`src/lib/analytics.ts`): Umami loads only on the hosts listed there,
  never on localhost, the desktop app or a self-hosted copy. app.scalir.org has its own Umami
  site id there (`aea08042-861f-498a-96ae-ac405e652672`), and its events carry no query string or
  hash (`data-exclude-search`, `data-exclude-hash`), so file names and handover parameters never
  reach analytics.
- The app build ships its own `robots.txt` (crawling allowed, no Sitemap line, because the app is
  `noindex`) and none of the old landing site's `sitemap.xml`, `llms.txt` or `img/` (`vite.config.app.ts`).

## The handover ("Launch full app" with files)

With no files, "Launch full app" is a plain link with `?goal=…&format=…`. With files:

1. The embed opens `FULL_APP_URL?goal=…&format=…&handover=1&from=<the page's origin>` in a new tab
   (not `noopener`: the app needs `window.opener`).
2. The full app takes the handover query out of its address, and only if `from` is in its
   `HANDOVER_ORIGINS` posts `{ type: 'scalir:ready', v: 1 }` to its opener, targeted at `from`.
3. The embed accepts `ready` only from the app's origin and from the tab it opened, then posts the
   original files, the settings and the visitor's own presets, targeted at the app's origin.
4. The app accepts one message, only from `from` and from its opener, validates it (files, known
   settings in range, well-formed presets), and runs the files.

Tab to tab on the same device: nothing goes over the network. If the tab is blocked or the app
never says ready within 10 s, the files stay in the embed with "Your files stay here. Add them
again in the full app." and a plain link. While one handover waits, further clicks do nothing.

Build-time settings (Vite env, set when building):

| Variable | Used by | Default |
|---|---|---|
| `VITE_FULL_APP_URL` | the embed: where "Launch full app" goes | `https://app.scalir.org/` |
| `VITE_SIGNUP_URL` | the sign-up link in the converted tally's second sentence; empty (default) leaves the sentence out of the bundle | empty |
| `VITE_HANDOVER_ORIGINS` | the full app: comma-separated origins allowed to hand files over | `https://scalir.org,https://staging.scalir.org` |
| `EMBED_BASE` | `build:embed`: the bundle's base path | `/apps/image-optimiser/` |

A `Cross-Origin-Opener-Policy: same-origin` header on either site would cut the opener link and
break the handover: don't set it on pages that carry the tool, nor on app.scalir.org.

## Docker

`Dockerfile` builds the full app (`npm run build:app`) and serves `dist-app` from nginx: the
self-host image. `Dockerfile.landing` builds the old landing site. See the root README.

```bash
docker build -t scalir-tool . && docker run --rm -p 8080:80 scalir-tool   # http://localhost:8080
```
