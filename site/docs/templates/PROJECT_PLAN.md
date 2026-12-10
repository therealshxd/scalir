# {{NAME}} build plan

| | |
| --- | --- |
| Client | {{NAME}} |
| Slug | {{SLUG}} |
| Live domain | https://{{DOMAIN}} (`www` redirects to it) |
| Staging | https://{{SLUG}}-staging.shad.digital (until launch) |
| Stack | Payload CMS 3, Next.js 16, PostgreSQL, Dokploy on the Shad Digital VPS, from shad-digital-service-boilerplate |
<!-- design:lovable -->
| Brief | [docs/brief.md](docs/brief.md) (Lovable prompts: [docs/lovable-prompt.md](docs/lovable-prompt.md)) |
| Design source | Lovable export in `design/lovable/` |
<!-- /design -->
<!-- design:figma -->
| Brief | [docs/brief.md](docs/brief.md) (Figma design brief: [docs/figma-brief.md](docs/figma-brief.md)) |
| Design source | Figma file, linked with its frames from `design/figma.md` |
<!-- /design -->
| Language | British English (unless the brief says otherwise) |
| Release rule | Nothing merges into `main` (live) until the client has approved the site on staging |

How each phase is done: [docs/PLAYBOOK.md](docs/PLAYBOOK.md). Known pitfalls:
[docs/LESSONS.md](docs/LESSONS.md).

## Phases

### Phase 0: repo, staging and coming soon
Goal: a staging site the client can open, and a branded coming soon page on the live domain.

- [ ] Repo `shad-digital/{{SLUG}}` from the boilerplate, branches `main` and `staging`; protect `main` (pull requests only)
- [ ] `node scripts/new-project.mjs` run; first migration created; local site seeded and running
- [ ] Coming soon page: design's logo, colours (brand tokens), fonts; its wording in the Coming soon global and the phone and email in Site settings → Company, on staging and live
- [ ] Shad: DNS for `{{SLUG}}-staging.shad.digital`, `{{DOMAIN}}` and `www` pointing at the VPS
- [ ] Dokploy project, staging and live apps and databases (`docs/deployment.md`), first admin user `hello@shad.digital` on each
- [ ] First pull request `staging` → `main` so the coming soon page goes live

Done when: the coming soon page loads on the live domain over HTTPS, and staging loads with `NOINDEX`.

### Phase 1: design inventory
Goal: an agreed map from the design to the boilerplate's blocks before any build.

<!-- design:lovable -->
- [ ] Read every page and component in `design/lovable/`
<!-- /design -->
<!-- design:figma -->
- [ ] `design/figma.md` lists the Figma file and every page's desktop and phone frame; read each frame (layer names, screenshot) and the variables
<!-- /design -->
- [ ] Fill in `docs/block-map.md`: each section to an existing block, a new block, or a change
- [ ] List open questions for Shad (contacts, departments, careers, legal pages, case studies)
- [ ] Design checked with `design:design-critique` and `design:accessibility-review` before the client signs it off

Done when: Shad approves `docs/block-map.md`. Stop here until then.

### Phase 2: design port
Goal: staging looks exactly like the design, and every word is editable.

<!-- design:lovable -->
- [ ] Brand tokens, fonts (exact files the design loads, via `next/font/local`), `src/styles/design.css`
<!-- /design -->
<!-- design:figma -->
- [ ] Brand tokens from the Figma variables, fonts (the Google Fonts files of its text styles, via `next/font/local`), `src/styles/design.css`
<!-- /design -->
- [ ] Block markup matched to the design; new blocks built; unused blocks removed from `layoutBlocks`
- [ ] Seed rewritten with the design's copy and images; contact cards, header, footer
- [ ] Every page checked against the design at 390, 820 and 1440px (`pnpm qa:crawl`, screenshots)
- [ ] Seed staging (`ALLOW_SEED` on, seed, `ALLOW_SEED` off) and check it there
- [ ] `/code-review` on the phase's changes; findings fixed

Done when: every page on staging matches the design and every section is editable.

### Phase 3: careers (if the client hires through the site)
- [ ] `site.config.ts` → `careers.qualification` set for the trade (or `null`)
- [ ] Jobs, application form and CV handling checked; Site settings → Careers wording and recipients
- [ ] Retention period agreed (6 months default)
- [ ] `/code-review` on the phase's changes; findings fixed
- [ ] `/security-review` on applications and CV uploads; findings fixed

### Phase 4: forms and email
- [ ] Enquiry form fields and its emails (Forms → Emails) agreed; contact tokens (`[phone]`) used
- [ ] Spam protection checked: honeypot, rate limit, Turnstile or reCAPTCHA (keys added at go-live)
- [ ] `/code-review` on the phase's changes; findings fixed
- [ ] `/security-review` on the forms, sign-ups and their emails; findings fixed

### Phase 5: SEO and GEO
- [ ] SEO tab on every page and service; "Hide from search engines" on placeholder legal pages
- [ ] Site settings → SEO: business details, areas covered, social profiles
- [ ] FAQs agreed with the client, entered in FAQs and chosen on the home page and each service (one page per question)
- [ ] `/sitemap.xml`, `/robots.txt` and `/llms.txt` checked
- [ ] `searchfit-seo:technical-seo`, `searchfit-seo:schema-markup`, `searchfit-seo:ai-visibility` and `searchfit-seo:broken-links` on staging; findings fixed or listed
- [ ] `/code-review` on the phase's changes; findings fixed

### Phase 6: QA, content and launch
QA and content
- [ ] `pnpm qa:crawl`, `pnpm qa:a11y`, `pnpm qa:lighthouse` on staging; fix anything serious
- [ ] Final content and images from the client; legal pages checked
- [ ] Client approves the site on staging (required before any merge to `main`)

Go-live (keys and accounts are added here)
- [ ] Email → Sending: Resend (domain verified, API key) or SMTP, sender, "Send form notifications to"; Email → Design checked; test email sent
- [ ] Turnstile (or reCAPTCHA v3) keys for the live domain and staging in Site settings → Spam protection
- [ ] Analytics (Umami, or GA4 with cookie consent) in Site settings → Analytics; Search Console in Site settings → SEO
- [ ] `engineering:deploy-checklist` run before the release pull request
- [ ] Release pull request `staging` → `main` merged
- [ ] Staging app swapped in as the live app (`docs/deployment.md` §6); old live app deleted
- [ ] Live QA while logged in (coming soon still on), test enquiry and application
- [ ] `COMING_SOON=false`, the Coming soon switch off, Site settings → SEO → "Hide the whole site" off
- [ ] Sitemap submitted in Search Console; Rich Results Test on the home page, a service, an article and a job
- [ ] Off-server backups of the database and the media and CV volumes
- [ ] After launch, before new work: the staging copy of live and its refresh job (`docs/deployment.md` → Staging: a copy of live); content changes from then on by data migration (`docs/PLAYBOOK.md`)

Done when: the full site is live on the client's domain.

### Phase 7: handover
- [ ] Admin and editor accounts for the client
- [ ] Short walkthrough: editing pages, posting a job, reading applications and enquiries
- [ ] Care plan agreed

## Open questions

- [ ] Departments, their emails and phone numbers (contact cards)
- [ ] Who receives enquiry and application emails
- [ ] Careers: needed? Licence or qualification the trade requires?
- [ ] Case studies: real ones, illustrative placeholders, or hidden?
- [ ] Legal pages: who supplies the wording
- [ ] Analytics: Umami (no banner), or GA4, Google Ads, Meta or TikTok (cookie consent)

## Progress log
<!-- One dated line per finished task, newest last -->
- {{DATE}}: Project created from shad-digital-service-boilerplate.
