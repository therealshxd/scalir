# Scalir site

The Scalir website (scalir.org) on Payload 3 and Next 16, built on the Shad Digital core from the
service boilerplate. Shared Shad Digital rules (workflow, branches, copy, code, migrations,
secrets) load from `~/projects/business/CLAUDE.md`; this file adds the project's facts.

- Plan: `../docs/superpowers/plans/2026-12-10-plan-2-payload-site.md` (Plan 2). Spec:
  `../docs/superpowers/specs/2026-12-09-scalir-on-payload-design.md`. Design: `../DESIGN.md`
- The image tool lives in `../apps/image-optimiser/` and is only ever loaded through its `mount()`
  contract; the site never imports tool source
- Kept collections: Pages, Media, Users, FAQs, FAQ topics, Redirects, Forms, Form submissions
  (forms are for lead generation later, unused for now). Globals: Site settings, Email, Coming
  soon (left off), Header, Footer. No mailing list, blog, services, team or any optional module
  (`modules: []` in `src/site.config.ts`)
- How the site works: `docs/architecture.md`; how each phase is done: `docs/PLAYBOOK.md`; servers:
  `docs/deployment.md`
- Payload reference: `.claude/skills/payload/SKILL.md`. Tailwind v4: brand colours in
  `src/styles/brand-tokens.css`, the design's CSS in `src/styles/design.css`, components in
  `src/styles/components.css`, fonts in `src/fonts.ts`. Fixed project details: `src/site.config.ts`
- Shared code in `src/core/` comes from shad-digital-boilerplates: never edit it here
  (`pnpm core:check`); fix it in `core/` there and sync. Some core modules (careers, galleries,
  reviews, newsletters, mailing list) stay in the tree, unused
- Every variable, with its purpose: `.env.example`. Features are switched in the admin; the
  environment holds secrets and per-server overrides, read at runtime

## Commands
```
docker compose -p scalir up -d    # local Postgres (port from DB_PORT in .env); docker compose -p scalir stop when done
pnpm dev | pnpm build | pnpm lint
pnpm generate:types               # after any collection, global or block change
pnpm generate:importmap           # after adding admin components; commit the result
pnpm migrate:create <name>        # after any schema change; commit the migration
PAYLOAD_SECRET=build-time-placeholder SKIP_TYPECHECK=true pnpm build   # build with no database
```

## Project rules
- Nothing queries the database at build time; every page is `force-dynamic`
- Every visible word is editable in the admin; alt text is required on every image
- British English, sentence case, no em dashes in new copy and admin labels. Page copy imported
  from the old site moves word for word; never invent copy
- Never print or commit `.env` or `~/.config/dokploy/*`
