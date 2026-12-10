# Shad Digital service boilerplate

The starting point for every Shad Digital service-business website: Payload
CMS 3 + Next.js 16 + PostgreSQL, deployed with Dokploy. It is the first full
build (24k Security, October 2026) with the client taken out, so every fix
from that build is already in place.

**Included and working:**
- Pages and service pages built from a shared library of 18 section blocks.
- Posts, case studies, standards and accreditations, and team.
- Careers: jobs, filters, applications with private CVs, emails, automatic
  deletion and CSV export.
- Enquiry forms from the form builder, drawn in the design, with spam protection.
- Contact cards, so phone numbers and emails are typed once.
- Branded emails sent by Resend or SMTP, and Turnstile or reCAPTCHA spam checks, configured in
  the admin with encrypted keys (the Shad Digital core: email, spam, SEO, analytics, mailing list).
- A coming soon page with a launch switch in the admin, an editor preview and the privacy policy
  as a popup.
- SEO and GEO: sitemap, robots, `llms.txt`, structured data, FAQ sections,
  and analytics with a consent banner.
- Mobile Lighthouse 95+ with accessibility 100.
- QA scripts.

## Start a new project

```bash
# 0. Brief and design: in Claude Code run /service-site-brief <client> <notes or URL>, agree
#    docs/brief.md with the client, then build the design in Lovable (docs/lovable-prompt.md)
#    or Figma (docs/figma-brief.md)

# 1. Copy the boilerplate (not its git history, dependencies or local files)
rsync -a --exclude node_modules --exclude .next --exclude .env \
  --exclude 'public/media' --exclude private \
  ~/projects/business/tools/shad-digital-boilerplates/service/ ~/projects/business/client-sites/<slug>/
cd ~/projects/business/client-sites/<slug>

# 2. Lovable: put the export in design/lovable/ (delete any .env in it)
#    Figma: list the file and its frames in design/figma.md

# 3. Fill in the project details, .env and the project documents
node scripts/new-project.mjs --slug <slug> --name "<Client Name>" --domain <domain> \
  [--design lovable|figma] --phone "<020 0000 0000>" --email <info@domain> [--locality <Town>] [--legal-name "<Ltd name>"]

# 4. Local database, first migration, starter content
docker compose -p <slug> up -d
pnpm install
pnpm migrate:create initial
NODE_ENV=production pnpm payload migrate
NODE_ENV=production ALLOW_SEED=true pnpm seed
pnpm dev        # http://localhost:3000, admin at /admin (create the first user)

# 5. Git
git init -b main && git add -A && git commit -m "Start from shad-digital-service-boilerplate"
git checkout -b staging
```

Then work through `PROJECT_PLAN.md` from Phase 0. For Claude Code, start the
session in the project folder: `CLAUDE.md` points it to the plan, the
playbook and the lessons.

## Documents

| File | What it's for |
|---|---|
| [CLAUDE.md](CLAUDE.md) | Instructions for Claude: stack, commands, how the site is built, rules |
| [docs/PLAYBOOK.md](docs/PLAYBOOK.md) | How each phase is done, including porting a Lovable design |
| [docs/LESSONS.md](docs/LESSONS.md) | Every problem from the first build, its cause and where it's fixed |
| [docs/deployment.md](docs/deployment.md) | Dokploy setup, the API helper, launching by swapping staging in, backups |
| [.claude/skills/service-site-brief](.claude/skills/service-site-brief/SKILL.md) | Skill: client brief, and Lovable prompts or a Figma design brief, for a new site |
| [docs/templates/](docs/templates) | `PROJECT_PLAN.md` and `block-map.md` templates (copied by `new-project.mjs`) |

## Scripts

| Command | What it does |
|---|---|
| `node scripts/new-project.mjs …` | Sets up a fresh copy for a client |
| `pnpm migrate:create <name>` | Payload's migrate:create, then fixes its known problems |
| `pnpm qa:crawl <url>` | Checks every page (status, images, alt text, console errors, title, description, one `h1`, sideways scrolling at 390 and 820px). `PREVIEW=1` browses as an editor. |
| `pnpm qa:a11y <url> [paths]` | axe accessibility check at desktop and phone width |
| `pnpm qa:lighthouse <url> [paths]` | Mobile Lighthouse scores with the LCP breakdown |
| `scripts/dokploy.py` | Dokploy API helper (copy to `~/.config/dokploy/`; see deployment.md) |

The QA scripts use Playwright's Chromium (`pnpm exec playwright install chromium`)
or the browser in `CHROME_PATH`.

## Language

Every site is written in British English unless the client asks otherwise.

## Updating the boilerplate

When a project fixes something that every site would want, port the fix
here, add it to `docs/LESSONS.md`, and check the boilerplate still builds,
migrates, seeds and passes `qa:crawl` and `qa:a11y` from an empty database.
