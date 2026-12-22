# Contributing to Scalir

Thanks for taking the time to help out! Scalir is a free, privacy-first image
optimiser built on the belief that simple, useful tools shouldn't be locked behind
accounts and paywalls. Contributions that keep it fast, private, and easy to use are
very welcome.

A quick heads-up: this is a small, **solo-maintained** project. Reviews may not be
instant — please be patient, and for anything non-trivial, **open an issue first** so
we can agree on the approach before you invest time in a PR.

By participating you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Ways to contribute

- **Report a bug** — use the Bug report form under [Issues → New issue](https://github.com/therealshxd/scalir/issues/new/choose).
- **Suggest a feature** — use the Feature request form. Tell us the problem you're
  trying to solve, not just the solution.
- **Send a pull request** — fixes, docs, tests, or features discussed in an issue.
- **Report a security issue** — please **don't** open a public issue; see
  [SECURITY.md](./SECURITY.md).

## Development setup

```bash
npm install
npm run dev:app    # http://localhost:1420
```

There are two build targets — keep both in mind when changing the tool:

```bash
npm run build:app    # the full app → dist-app/
npm run build:embed  # the embed the website mounts → dist-embed/
```

The scalir.org website is not in this repository; it has its own.

This project pins **npm 11** via the `packageManager` field. Run `corepack enable` once
(Corepack ships with Node 22) so your local npm matches CI and the Docker builds.

## Branching & releases

Scalir uses two long-lived branches:

```
feature/* ──▶ dev ──▶ main (live)
               └────▶ beta (desktop betas)
```

- **`main`** — production. Deployed to scalir.org. Never commit directly.
- **`dev`** — integration branch where work lands and is tested before release.
- **`feature/*`** (or `fix/*`, `chore/*`) — short-lived branches off `dev`; open a PR back into `dev`.
- **`beta`** — what is published as a desktop beta. Merge `dev` into it when a beta is due.

Promote changes forward only: `dev → main`.

### Versioning (Semantic Versioning)

One version number per release cycle. When a new cycle starts on `dev`, bump the version
once; that same number is what ships on `main`.

```bash
# On dev, at the start of a cycle (PATCH / MINOR / MAJOR or an explicit number):
npm version 1.0.3 --no-git-tag-version
```

This runs `scripts/sync-version.mjs` automatically, keeping `package.json`,
`src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` in lockstep. Record the changes
under the new version heading in [CHANGELOG.md](./CHANGELOG.md).

### Cutting a release (on `main`)

Once a version is merged through to `main`, tag it — **the tag is what triggers the
desktop installer builds and the GitHub Release**:

```bash
git tag vX.Y.Z
git push origin vX.Y.Z
```

Do not tag from `dev`; only `main` releases and `beta` betas get tags.

### Cutting a beta (on `beta`)

Betas use a pre-release version, set on `beta` before tagging:

```bash
git switch beta && git merge dev
npm version 1.5.0-beta.1 --no-git-tag-version   # commit, then:
git tag v1.5.0-beta.1 && git push origin beta v1.5.0-beta.1
```

A tag containing `-beta.` builds with `src-tauri/tauri.beta.conf.json` and becomes a draft
**pre-release**. GitHub never treats a pre-release as "latest", so installed stable apps are
never offered it. Beta builds update from the `beta-channel` feed instead, which
`.github/workflows/beta-channel.yml` fills whenever a release is published: beta testers get
the next beta, or the next stable release when that is newer. On Windows a beta ships as the
`.exe` installer only (MSI refuses a version such as `1.5.0-beta.1`).

The tag runs `.github/workflows/release.yml` (a single matrix over Windows + Linux), which
builds the installers **and signed auto-updater artifacts**, then publishes one draft GitHub
Release with a combined `latest.json`. This relies on two repo secrets —
`TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — whose private key is
held by the maintainer (never committed). Review the draft release, then publish it.

### Environments (maintainer notes)

- **Production** — the full app at https://app.scalir.org, built from `main` by the "App package"
  workflow and sent to the host by the maintainer (`scripts/send-app.sh`). The website at
  scalir.org lives in a separate, private repository.
- **Staging = beta** — https://scalir-app-staging.shad.digital. Whatever is on staging is the
  beta: anyone can try it there before it reaches the live app.
- **Branch protection** — recommended: protect `main` so changes require a PR with green
  CI (GitHub → Settings → Branches).

## Before you open a PR

Please make sure both of these pass:

```bash
npm test           # vitest engine suite (runs in Node, no browser needed)
npm run check      # svelte-check / TypeScript
```

> **Known quirk:** `npm run check` reports one pre-existing error in `vitest.config.ts`
> (`Module '"vitest/config"' has no exported member 'defineConfig'`). It is unrelated to
> your change and safe to ignore — the tests still pass. Don't "fix" it as part of an
> unrelated PR.

If your change touches the UI, also do a quick manual pass in `npm run dev:app` (drag in a
few images, optimise, download) and include a screenshot or short clip in the PR.

## Architecture notes

The image engine lives in [`src/core/`](./src/core) and is deliberately **framework-free**.
It talks to the outside world only through the `Codecs` interface, which is why it can be
unit-tested in Node with mock codecs.

- `optimise.ts` — the rules (resize → compress → name), orchestrated.
- `rules.ts` — format detection, resize math, quality search.
- `codecs.ts` — jSquash (WASM) bindings for the browser.
- `exif.ts` / `naming.ts` — orientation handling and output filenames.

When you change engine behaviour, **add or update tests in
[`test/core.test.ts`](./test/core.test.ts)** using the existing `MockCodecs` pattern.
Keep the engine free of Svelte/DOM imports.

## Pull request guidelines

- Keep PRs **small and focused** — one logical change per PR.
- **Link the issue** the PR addresses.
- Describe the **user-visible impact** (what changes for someone using the tool).
- Match the existing commit style — short, imperative subject lines (e.g.
  `Add AVIF output option`, `Fix EXIF orientation on portrait JPEGs`).
- Don't add network calls, telemetry, or uploads. Scalir is **100% client-side** and
  must stay that way.
- Avoid pulling in heavy new dependencies without discussing it first.

Not sure about something? Open an issue or email **hello@shad.digital**. Thanks again!
