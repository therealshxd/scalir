---
name: service-site-brief
description: Write the brief for a new Shad Digital service-business website. It runs client discovery into a project brief (docs/brief.md), then writes the design document from it: Lovable prompts (docs/lovable-prompt.md) or a Figma design brief (docs/figma-brief.md), shaped so the design ports straight onto the service boilerplate in shad-digital-boilerplates. Use for /service-site-brief, "brief for a new client", "new website brief", "discovery for <client>", "write the Lovable prompt", "write the Figma brief", or turning call notes, an email or an existing website into a brief.
argument-hint: "[client name or slug] [notes, URL or file]"
---

# Service site brief

Two documents for a new client, in this order:

1. **`docs/brief.md`**: the project brief (what the business is, what the site
   must do, what the client owes). Template: [templates/brief.md](templates/brief.md).
2. The design document, for the tool the design is made in (below):
   - **`docs/lovable-prompt.md`**: the prompts to paste into Lovable. Template:
     [templates/lovable-prompt.md](templates/lovable-prompt.md).
   - **`docs/figma-brief.md`**: what to design in Figma and how to lay out the file. Template:
     [templates/figma-brief.md](templates/figma-brief.md).

The site is then built on
`~/projects/business/tools/shad-digital-boilerplates/service` (Payload CMS +
Next.js). The brief feeds `scripts/new-project.mjs`, `src/site.config.ts` and
`PROJECT_PLAN.md`. The design document asks for a design whose sections map
onto the boilerplate's blocks, so Phase 1 (block map) and Phase 2 (design port)
need few new blocks.

## The design tool

Ask which tool the design is made in, unless the user has said (record it in
the brief's Build setup as `--design`):

- **Lovable** (`lovable`, the default): prompts that build the design as a
  React app, exported to `design/lovable/`. Quick, and the port reads real
  markup.
- **Figma** (`figma`): a design brief for a Figma file, for more control over
  the design. The port reads it through the Figma connector, so the file
  follows the brief's file rules (frames named by route, sections by block,
  colours as variables named after the brand tokens). The design can be drawn
  by hand, or Claude can draft a first version in Figma from the brief (load
  the `figma-generate-design` skill) for Shad to refine.

## Where the files go

- In a project folder made from the boilerplate (it has `src/site.config.ts`):
  write to its `docs/`.
- Otherwise: `~/projects/business/client-sites/<slug>/docs/`. Create the folder. Copying the
  boilerplate into it later (README → "Start a new project") keeps the brief.
- Slug: lower-case client name with hyphens, e.g. `acme-plumbing`.

## Steps

1. **Gather what already exists.** Use the user's notes, emails and files. If
   there's a current website, fetch the home page, services, about and contact
   pages. Take facts only: services, areas, phone numbers, emails, address,
   company number, accreditations, team. Check the boilerplate's
   `src/site.config.ts` and `docs/templates/block-map.md` if anything about the
   build is unclear.
2. **Fill in the brief** from the template. Anything not supplied is marked
   `[TO CONFIRM]`. Never fill a gap with a guess that reads as fact.
3. **Ask once for the gaps that matter.** Group them into one message (or one
   AskUserQuestion with up to 4 questions). Ask for the decisions that change
   the build first: pages, departments and contact cards, careers and licence,
   case studies and reviews, blog, the design tool. Leave the rest as
   `[TO CONFIRM]` in the
   brief's "Open questions" for Shad to take to the client.
4. **Write the design document** from the brief using its template:
   - Lovable: `docs/lovable-prompt.md`. Prompt 1 sets the design system and
     the home page; later prompts add the other pages, reusing its section
     styles. Keep every constraint in the template's "Build rules" block: that
     block is what keeps the design portable.
   - Figma: `docs/figma-brief.md`. List every page's sections with their block
     names, and keep the template's "File rules" as they are: they are what
     keep the design portable.
5. **Report**: both file paths, the design tool, the open questions, and the
   setup command from the brief's last section.

## Rules

- **British English** for everything, unless the client says otherwise
  (record it under Language). That means spelling (colour, organise,
  licence as a noun, centre), £, dates as 14 October 2026, and UK phone
  formats (020 7946 0000 displayed, `tel:+442079460000` dialled).
- **Never invent** testimonials, ratings, review counts, client names,
  statistics, years in business, accreditations or results. Use what the
  client supplied, or mark `[TO CONFIRM]`. The design shows an honest empty
  state for reviews. Case studies are labelled "Illustrative example" until
  real ones arrive.
- Facts in the brief must come from a source: the user, the client, or the
  client's existing site (say which). Recommendations are labelled as
  recommendations.
- Keep the brief short enough to send to the client: plain words, no
  framework names, no internal file paths except in "Build setup".
- Contact details are organised by department (Enquiries, Sales, Support…).
  Each department becomes a contact card with a label, phone and email, so
  the brief lists them that way.
- One page per service. Each service needs a name, a one-line summary, who
  it's for and what's included. Four to six services suits the layout.
- API keys and accounts (email sending by Resend or SMTP, Turnstile or
  reCAPTCHA, analytics, Search Console) are added by Shad at go-live. List
  what's needed, don't ask for keys now.
