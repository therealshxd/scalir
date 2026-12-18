# Proposal: split Scalir into an app repo and a site repo

Status: proposal for Shad's decision, written 2026-12-18. Nothing here has been done: no repo created,
no file moved, nothing pushed to `dev` or `main`.

Prompted by Shad (2026-12-18): "we might want to split the app and website into different repos".

## Recommendation

**Yes, split, and do it now**: after PR #48 merges and before Plan 2's Task 3, while the site is three
commits old, nothing of it is deployed and no tag, release or installed app depends on it.

- **`therealshxd/scalir` stays the app repo**, public, MIT, under its current name. Its tags, GitHub
  Releases, stars, issues and the desktop updater endpoint
  (`github.com/therealshxd/scalir/releases/latest/download/latest.json`, baked into every installed
  app) must not move. So the site is the part that leaves.
- **`therealshxd/scalir-site` is new**: the Payload site at the repository root, with the core in it.
  The core's deploy workflow, `release.sh`, `.release-exclude`, `core:check` and the shared rules in
  `~/projects/business/CLAUDE.md` then apply as written.
- **The site takes the tool's built embed from a GitHub Release asset of the app repo, pinned by
  version and checked by hash.** Nothing else crosses.

Why, in order of weight:

1. **The two halves have different lives.** The tool is npm, Vite, Svelte, Rust, signed installers,
   SemVer tags on `main` and an open-source community. The site is pnpm, Next, Payload, migrations,
   a database, Dokploy and a client-style release flow. They already share no `node_modules` and the
   site "never imports tool source" (`site/CLAUDE.md`): the only contract is the built `embed.js`.
   A repo boundary on that contract costs little.
2. **It settles Plan 2's question 1 (lean `main`) without a compromise.** The app repo keeps
   `feature/*` to `dev` to `main` with tags, as its contributors and CHANGELOG expect. The site repo
   follows the shared rule exactly (lean `main`, release pull request, no merging `dev` into `main`).
   Neither side bends.
3. **Plan 2 Task 12's workarounds disappear.** No core patch for `SITE_DIR` and `DOCKER_CONTEXT`, no
   copy of `deploy.yml` at the root, no `paths:` filter to save shared minutes, no root-context Dockerfile
   that builds the tool before the site, no `site` job inside the tool's `ci.yml`. The core's workflow,
   `core.mjs sync` and `core:check` all assume the site is at the root.
4. **Noise and risk are separated.** Payload and Next Dependabot PRs stop landing in the repo that
   signs desktop installers; a Tauri or tool change stops triggering (or being gated by) site builds.
5. **The core stays out of a public repo** if Shad chooses a private site repo (see below).

What it costs, honestly:

- A tool change the site needs is now two steps: merge in the app repo, cut a release, then a pull
  request in the site repo that bumps the pin. Plan 2 Task 6 (`settings` in `mount()`) is the first
  such change. Expect minutes to an hour of lag, not days, because the bump is automated (below).
- Two repos, two CI setups, two sets of settings for one person to keep in step.
- Shared design files need a rule (below).
- If Shad would rather have one repo for the whole story, the monorepo works: it is just the more
  awkward fit for the core and for lean `main`. The split is a recommendation, not a necessity.

## What goes where

| Stays in `scalir` (app repo) | Goes to `scalir-site` (site repo) |
|---|---|
| `apps/image-optimiser/` (engine, tool, embed, full app, Tauri, tests, Dockerfiles) | `site/` moved to the repository root (`src/`, `package.json`, `Dockerfile`, `deploy/`, `scripts/`, `.release-exclude`) |
| Today's landing pages for scalir.org (`src/lib`, `build:seo`, `Dockerfile.landing`, `nginx.conf`), **until the switchover**, then removed (Plan 3) | Plan 2 and Plan 3 (`docs/plans/`), the site's `CLAUDE.md`, `docs/` (architecture, deployment, playbook, lessons) |
| `.github/` (CI, `release.yml`, Dependabot, issue and PR templates), `LICENSE` (MIT), `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, README, ROADMAP, CHANGELOG | Its own `.github/` (the core's `deploy.yml` unchanged, a CI job, Dependabot, the embed-bump workflow) |
| `DESIGN.md`, `PRODUCT.md`, `design/` (tokens, fonts, comps): the brand's source of truth | A committed copy of what the site needs from them (see "Shared design files") |
| The design spec and Plan 1 (and its follow-ups): they describe the contract | Plan 2 and 3 move; the spec stays and links to the new repo |
| `scalir-image-optimiser/` (the untracked folder): untouched | n/a |

Today's landing pages stay in the app repo because Dokploy builds scalir.org from there until
Plan 3's switchover. After the switchover they are deleted from the app repo in one cleanup PR
(`src/lib` pages, `build:seo`, the landing Dockerfile and nginx config), leaving the tool, the full
app (app.scalir.org), the desktop app and the self-host image.

### Shared design files

`design/tokens.json` is the source. Plan 2 Task 3 makes `scripts/tokens-css.mjs` write a second file
for the site (`scalir-tokens.css`). After the split the app repo still generates it, but the site
repo does not read the app repo's tree: the release asset carries `scalir-tokens.css` and
`tokens.json` beside the embed, and `pnpm embed:sync` in the site copies the CSS into
`src/styles/`. A site test fails if the committed file differs from the pinned release's copy. The
Atkinson woff2 (OFL, one file) is committed to the site once. `DESIGN.md` and `PRODUCT.md` stay in the
app repo; the site's `CLAUDE.md` links to them at the pinned tag.

## How the site gets the embed

### Options considered

| Option | Verdict |
|---|---|
| **GitHub Release asset** from the app repo (`scalir-embed-vX.Y.Z.tar.gz` plus `.sha256`), pinned in a lock file | **Recommended.** Public repo, so a plain `curl` needs no token. Site build stays fast and needs no Node or Rust toolchain for the tool. Pin plus hash makes the build reproducible. The tool's release process already exists. |
| npm package (npm registry or GitHub Packages) | Gives Dependabot for free, but it means publishing a package whose payload is WASM and workers, copied out of `node_modules` into `public/` by a script; GitHub Packages needs a token even to read; a new dependency and a new supply-chain surface for the sake of a file copy. Shad asks before any dependency is added. Not recommended. |
| Git submodule | The site CI needs the tool's whole toolchain and a full build every run; submodule pointers are easy to leave stale or detached; contributors trip over them. Not recommended. |
| Build the tool in the site's CI from a pinned tag | Works and needs no release asset, but every site build repeats `npm ci` and a Vite build with WASM, doubles the build's memory and minutes on the shared free plan, and the "built" tool then differs from what the app repo's own tests ran. Reasonable fallback only. |

### How it works

1. **App repo.** `release.yml` gets one extra job on every `v*` tag (ubuntu, a minute or two):
   `npm ci`, `npm run build:embed`, `npm run tokens`, pack `dist-embed/` plus `scalir-tokens.css` and
   `tokens.json` into `scalir-embed-<tag>.tar.gz`, write its SHA-256, upload both to the tag's release.
   The desktop installers stay as they are. For site iteration on `dev` the app repo can tag a
   prerelease such as `v1.4.0-rc.1`; the installer matrix skips tags containing a hyphen, and the
   embed job still runs. Draft releases are not publicly downloadable, so the site pins only published
   ones (the desktop draft is published after checking, as today).
2. **Site repo.** `embed.lock.json` holds `{ "version": "1.4.0", "sha256": "...", "previous": "1.3.9" }`
   (names only, nothing secret). The Dockerfile's embed stage downloads that release asset, verifies the
   hash, and extracts it to `public/apps/image-optimiser/`; the stage fails the build if
   `embed.js` is missing, which gives Plan 2 Task 12's "start-up check must request `embed.js`" without
   editing the core's `deploy.yml`. `softwareVersion` for the JSON-LD (Task 9) is read from the lock
   file instead of `apps/image-optimiser/package.json`.
3. **Updating to a new tool version.** A scheduled workflow in the site repo (daily, plus manual)
   lists the app repo's latest published release with `gh`, and if it is newer than the lock file, opens
   a pull request against `dev` that rewrites `embed.lock.json` and the token copy. That PR's build runs
   the usual start-up check, so a broken embed never reaches Dokploy. Merging to `dev` deploys staging;
   the release pull request to `main` deploys live, with a database backup first, as the shared rule
   says. Polling needs no cross-repo secret. If Shad wants it instant, the app repo can send a
   `repository_dispatch` instead, at the cost of a token in the app repo.
4. **Local development.** `EMBED_DIR=../scalir/apps/image-optimiser/dist-embed pnpm dev` (or
   `pnpm embed:sync --local <path>`) uses a local build of the tool instead of the pinned release, so
   Plan 2 Task 6 style changes can be tried before a release exists. CI never uses it.

### Cache headers (Plan 2's rules still hold)

The headers come from `next.config.ts` for the path `/apps/image-optimiser/`, not from where the files
came from: `embed.js` stays `no-cache`; `assets/*` stay `public, max-age=31536000, immutable`; the CSP
keeps `'wasm-unsafe-eval'`. Plan 2's e2e check on those headers is unchanged.

The follow-up note "keep the previous deploy's hashed chunks for a deploy or two" gets easier, not
harder: a replaced container drops the old chunks, so the embed stage also extracts the `previous`
version's `assets/` (hashed, so merging is safe) but only the current `embed.js`. The lock file's
`previous` field is moved by the bump workflow.

## Keeping history

The site is only three commits (`42b049d`, `60bb425`, `4796274`), so history is cheap to keep:

1. Make a throwaway clone of the repo, outside the working copy (`git clone --no-local`), in the
   scratchpad, not here.
2. Run `git filter-repo --path site/ --path docs/superpowers/plans/2026-12-10-plan-2-payload-site.md
   --path-rename site/: --refs feature/payload-site-2` (install `git-filter-repo` first; it is a
   single Python file). Commits that touch neither path are pruned; the three site commits and the plan
   2 edits survive, with their authors and dates. Fallback with nothing to install: `git subtree split
   --prefix=site -b site-only`, which keeps the site commits but not the plan file.
3. Push the result to the new repo as `dev`. History is intentionally not shared with the app repo, so
   no shared ancestry is needed and no force-push touches the app repo.
4. `main` of the new repo starts as one initial commit (README, licence notice) so the first release pull
   request has something to target.

No history rewrite happens in `scalir`. `site/` is removed there by an ordinary commit (below).

## PR #48 and `feature/payload-site-2`

- **PR #48** (`feature/payload-site` into `dev`, plan 1's embeddable tool and full app) is unaffected: it
  holds the tool, not the site. Merge it as planned; it is the first step of the sequence.
- **`feature/payload-site-2`** is stacked on #48 and mixes site commits with docs commits. Once the new
  repo's `dev` has the site history: open a small PR from it (or a new `docs/` branch from `dev`) carrying
  only the docs that stay (this proposal, the spec and plan 1 follow-up edits, `design/` changes), then
  delete the branch after that merges. Do not merge it as it is: it would put `site/` into `dev`. Deleting
  a branch is not a force-push, but Shad should say when.
- Until Shad decides, nothing changes: `feature/payload-site-2` stays checked out and keeps its commits,
  and this document is the only addition.

## Public or private site repo

**Recommendation: private**, decided by Shad.

- The core is Shad Digital's shared code (the boilerplates repository carries no licence file), and
  `site/` includes its Payload config, access control, deployment notes and seed content. The open-source
  promise is about the tool ("free, private, in-browser", MIT), which stays public. The website's text
  is public on the web anyway.
- The site repo's licence is then "all rights reserved" (no licence file, or a short notice), and the
  app repo's `README` says the website is built separately.
- Costs of private: GitHub Actions minutes on the free plan are metered for private repositories (the
  core's workflow already warns that they are shared); a Docker build of the site per push to `dev`
  or `main` uses several. The deploy workflow only builds `dev` when a staging app is configured, which
  helps. CodeQL needs GitHub Advanced Security on private repositories, so the site would rely on
  Dependabot alerts, `pnpm audit` in CI and the shared `/security-review`.
- If Shad prefers public: pick a licence for the site's own code (MIT would match the app) and confirm the
  core may be published first; then CodeQL default setup and unmetered minutes apply as in the app repo.
- Either way the app repo stays public, so the site's build can download the release asset without a token.

## CI, Dependabot, CodeQL, secrets and Dokploy

| | App repo `scalir` | Site repo `scalir-site` |
|---|---|---|
| Branches | `feature/*` to `dev` to `main`, tags `vX.Y.Z` on `main` (unchanged) | Shared rules: work on `dev`, lean `main` by release pull request (`sh scripts/release.sh`), no merging `dev` into `main` |
| CI | `ci.yml` unchanged; no site job is added | A CI job (pnpm install, lint, `core:check`, `test:int` with a Postgres service), plus the core's `deploy.yml` unchanged (it also runs on pull requests into `main`) |
| Releases | `release.yml` plus the embed job above | The release pull request; merging it deploys live |
| Dependabot | Unchanged: npm, cargo, github-actions, weekly, target `dev`, minor and patch grouped | New file: pnpm and github-actions, weekly, target `dev`; group `payload` and `@payloadcms/*` together so they move as one; Next, React and Payload majors stay manual |
| CodeQL | Default setup, unchanged | Only if public or on Advanced Security; otherwise none |
| Secrets (names only) | `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, `GITHUB_TOKEN`. If app.scalir.org moves to a GitHub build (Plan 1 follow-ups): `DOKPLOY_URL`, `DOKPLOY_API_KEY` and variable `DOKPLOY_APP_ID`, used only by workflows on pushes to `main` (fork pull requests receive no secrets) | `DOKPLOY_URL`, `DOKPLOY_API_KEY`; variables `DOKPLOY_APP_ID`, `DOKPLOY_STAGING_APP_ID`. `SITE_DIR` and `DOCKER_CONTEXT` are no longer needed |
| Dokploy apps | Today's scalir.org static app until the switchover (server build, auto-deploy on `main`); the dev preview app; app.scalir.org (tool-only image) | Staging (`dev`) and live (`main`) site apps, each with its Postgres, 1 GB limit, `autoDeploy: false`, daily backups to `db-backups` under `scalir/<environment>`, keep 14, proved by a manual run |
| Runtime env | The tool needs none | Per Dokploy app, from `.env.example`; names only in docs |

Two things to settle in Plan 3: the host `scalir.shad.digital` is the old landing's dev preview today and
Plan 2 earmarks it for the site's staging; the old preview should move to another shad.digital host (or be
retired) when the new staging app is created. And at the switchover the old static app's auto-deploy is
turned off, as Plan 3 already says; the old image is built by hand from the app repo's pre-cleanup tag
if the two-week rollback is needed, so tag it before the cleanup PR.

## Changes to plans 2 and 3

Plan 2 (moves to the site repo as `docs/plans/`, paths rewritten to the repo root):

- Header and **Branch**: new repo, `dev`; the site is at the root, not in `site/`.
- **Task 1/2**: already done; their commit ids change when history is rewritten (keep the old ids in the
  progress note).
- **Task 3**: `tokens-css.mjs` and its test stay in the app repo (a small PR there that adds the second
  output and puts the CSS in the release asset); the site side is `pnpm embed:sync` and the matching test.
- **Task 6** (`settings` in `mount()`): an app-repo task and PR, released as a version, then the site pins
  it. Reorder it before Task 7.
- **Task 7**: `scripts/apps-build.mjs` becomes `scripts/embed-sync.mjs`: download, verify, extract,
  with the local override. The App section and the registry are unchanged; the registry's version comes
  from the lock file.
- **Task 9**: `softwareVersion` from the lock file; the old assets (`og.png`, favicons) are copied once
  from the app repo at the old landing's last tag.
- **Task 10**: the import script reads the old Svelte pages. Keep it in the site repo with
  `OLD_SITE_DIR` pointing at a clone of the app repo at a named tag (or commit its generated seed and drop
  the script once it has run; the seed is committed already).
- **Task 11**: the parity script compares the live scalir.org (old) with the new site, as the spec says,
  instead of serving the old site's `dist/` from the tree, so it no longer needs the app repo.
- **Task 12**: delete the root-context Dockerfile, the core patch, the copied `deploy-site.yml`, the
  `paths:` filter and the `site` job in the tool's `ci.yml`. Keep: the initial migration, the start-up
  check (now an `embed.js` check in the Dockerfile), repository settings, docs. Add `.release-exclude`
  and `scripts/release.sh` from the core (the lean `main`), the Dependabot file and the embed-bump workflow.
- **Question 1** (lean `main`): answered by the split (site yes, app no); see below.

Plan 3 (written after Plan 2 lands, in the site repo):

- Staging and live Dokploy apps and the switchover are as already planned, with repository variables in
  the site repo.
- Add: the cleanup PR in the app repo (remove today's landing) after the two-week rollback window; the
  `v*` tag before it; app.scalir.org's own GitHub build if Shad wants it off server builds.
- Add: the Umami website ids, `analytics.scalir.org` and Search Console stay with the site.
- The design spec is updated to say the app repo and site repo are separate and to link here.

## Steps in order

1. **Shad decides** the questions below.
2. Merge PR #48 into `dev` (as planned, once reviewed).
3. App repo, PR into `dev`: the embed release job and the `tokens` second output (Plan 2 Task 3's
   generator half), the `settings` option (Task 6), README "Releasing the embed". Tag a release
   (`v1.4.0`, or a hyphenated prerelease first) and check that the asset downloads and the hash matches.
4. Create `therealshxd/scalir-site` (private or public as decided), empty.
5. In a throwaway clone, run the history extraction above; push to the new repo as `dev`; create its
   `main` with the initial commit.
6. In the new repo (as the site's own first PR on `dev`): `embed.lock.json`, `scripts/embed-sync.mjs`,
   the Dockerfile embed stage, CI job, Dependabot file, embed-bump workflow, `.release-exclude` and
   `release.sh` from the core, `CLAUDE.md` and README paths, plans moved. Check with GitHub's build; nothing
   is built on this machine.
7. In the app repo, PR into `dev`: remove `site/`, point the README and `CLAUDE.md` mentions at the new
   repo, keep the spec and plan 1, add the docs that stay. Then, with Shad's say, delete
   `feature/payload-site-2`.
8. Set the site repo's secrets and variables, create the Dokploy staging app and database with backups
   (Plan 3), and carry on with Plan 2's remaining tasks in the site repo.
9. Switchover as in Plan 3; two weeks later the cleanup PR in the app repo.

## What Shad must decide

1. **Split or stay?** (Recommended: split now.)
2. **Embed route**: release asset (recommended), npm package, submodule, or build from a pinned tag.
3. **Site repo public or private**, and its licence. (Recommended: private, no open licence. Needs
   a decision on CodeQL and minutes either way.)
4. **Repo name** (`scalir-site` suggested) and whether the repo lives under `therealshxd` or the
   `shad-digital` organisation (Scalir's repo is on the personal account because the fine-grained token
   could not reach the organisation).
5. **How the site follows the tool**: a daily bump pull request (recommended) or an instant
   `repository_dispatch`.
6. **Who deletes `feature/payload-site-2`** and when, and whether the old landing preview host moves.
7. **Whether app.scalir.org moves to a GitHub build** at the same time (adds Dokploy secrets to the
   public app repo).
8. **Lean `main`** (Plan 2 question 1): the split answers it as site yes, app no. Confirm.
