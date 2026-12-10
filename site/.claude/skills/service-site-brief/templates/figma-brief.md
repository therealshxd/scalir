# {{Client name}}: Figma design brief

From [brief.md](brief.md), {{date}}. What to design in Figma, and how to lay out the file so it
ports straight onto the service boilerplate. Whoever designs it (Shad, a designer, or Claude
drafting a first version through the Figma connector) follows the "File rules" exactly: they are
what keep the design portable. Put the logo and any photos into the file before starting.

When the design is approved, list the file and every frame's link in `design/figma.md` (template
at the end).

## The site

**{{Client name}}**, {{one-sentence description: trade, place, who they serve}}.

- Tone: {{tone}}. Audience: {{customers}}. Main action: {{call / enquire}}.
- Colours: {{brand colours or "from the logo"}}; {{dark or light}} theme.
- Photography: {{style}}. {{No people / no faces that look like staff}}.

## Pages and sections

One desktop frame (1440 wide) and one phone frame (390 wide) per page. Sections top to bottom; the
name after the colon is the section's layer name (see File rules).

**Home** `/`
1. `Hero: home`: one photo, headline, tagline, "{{primary action}}" and "Call {{main phone}}" buttons{{, optional enquiry form panel}}
2. `TrustStrip`: {{4 short points with icons}}
3. `ServicesGrid`: a card per service
4. `StandardsGrid` or `CardGrid`: {{why choose us / standards and accreditations}}
5. `CoverageMap`: {{area covered}}
6. `Testimonials`: {{genuine reviews supplied / the honest empty state "Reviews coming soon". Never invented}}
7. `FAQ`: {{4 to 6 questions from the brief, or "Question to confirm"}}
8. `EnquirySection`: intro and the form (name, email, phone, company, service, message)

**About** `/about`: `Hero: page`, {{story (`Statement` or `CardGrid`), standards, `TeamGrid`}},
`EnquirySection`.

**Service page** `/services/<slug>` (one template): `Hero: page` (service name, summary, call and
enquire buttons, side panel), `CardGrid` (what's included, checklist), `CardGrid` (how it works,
numbered steps), {{`CaseStudyFeature` labelled "Illustrative example"}}, `FAQ`, `ServicesGrid`
(the other services), `EnquirySection`.

**Contact** `/contact`: `Hero: page` with the main number, `ContactDepartments` (a card per
department: {{…}}), `EnquirySection`, `CoverageMap`.

{{**Careers** `/careers`: `Hero: page`, `CardGrid` (why work here), `JobListings` with filters,
and a job page with `ApplicationSection` (name, email, phone, {{licence number}}, role, message, CV
upload).}}

{{**Blog** `/blog` (`ArticleCards`) and an article page.}}

**Privacy policy** `/privacy-policy`: `Hero: page` and `Content`. A **404** and the **coming
soon** page.

Site-wide: **Header** (logo, menu with a Services dropdown, phone number, "{{primary action}}"
button) and the **mobile menu** open; **Footer** (strapline, services links, page links, a
contact block per department, legal links, "© {{legal name}}", company number {{…}}).

## File rules

- **Figma pages:** `Design system` (variables, text styles, components), `Desktop 1440`,
  `Phone 390`, and `Archive` for anything rejected.
- **Frames:** one per page and width, named by route: `/`, `/services/[slug]`, `/contact`.
- **Sections:** each section is one top-level frame inside the page frame, named
  `<Block>: <what it is>` with the block names above (`TrustStrip: Why clients choose us`). A
  section with no block yet is named `New: <what it is>`, so the block map shows it.
- **Colours** are variables in one collection, named after the site's brand tokens: `background`,
  `foreground`, `primary`, `primary-foreground`, `secondary`, `border`, plus any the design needs
  (`muted`, `accent`). Every fill and stroke uses one; no loose hex values. Text on every
  background passes WCAG AA (4.5:1).
- **Type:** Google Fonts only, at most two families (headings and text), as text styles named
  `display/h1`, `display/h2`, `display/h3`, `body/lg`, `body/base`, `body/sm`, `label`.
- **Spacing and radius** as number variables (`radius`, `section-y`, `gutter`), on an 8px grid.
- **Auto layout** on every section, card and component, so widths can change. Real text layers,
  never outlined; nothing flattened into images except photos.
- **Components** with variants: button (primary, outline; default, hover, focus), service card,
  icon card, numbered step, contact card, team card, case study card, article card, FAQ item
  (open, closed), form field (default, focus, error), dropdown menu.
- **Icons** as SVG components from one set (lucide); no icon font.
- **Content:** British English, sentence case, £, dates like 14 October 2026, UK phone formats.
  Never invent testimonials, ratings, review counts, client names, statistics, years of experience
  or accreditations: use the facts in the brief. Case studies say "Illustrative example".
- **Photos:** one optimised hero photo; elsewhere real photos where supplied, otherwise grey
  placeholders labelled with what goes there. Alt text noted in the layer description.
- **Maps** drawn as an OpenStreetMap-style placeholder (the site embeds OpenStreetMap, not Google).
- **No effects the site shouldn't have:** no carousels, no autoplaying video, no parallax.

## `design/figma.md` (fill in when the design is approved)

```markdown
# Design: Figma

File: <Figma file link>. Approved by {{client}} on {{date}}.

| Page | Desktop 1440 | Phone 390 |
|---|---|---|
| / | <frame link> | <frame link> |
| /about | | |
```
