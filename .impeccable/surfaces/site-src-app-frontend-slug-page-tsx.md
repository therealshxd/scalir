---
version: 1
slug: "site-src-app-frontend-slug-page-tsx"
primary_target: "site/src/app/(frontend)/[slug]/page.tsx"
related_targets: ["site/src/app/(frontend)/page.tsx","site/src/Header","site/src/Footer"]
---

## Scope and mode

The scalir.org site around the tool (Plan 2): Home, the convert and compress landing pages and the
text pages, plus the site header and footer. Persuade (Home, landing pages); text pages lean Read
inside the same grammar. Code-led (no image generation on this machine). Set unattended in Plan 2
Task 2 on 2026-12-10; awaiting Shad's approval of the comps
`design/comps/png/site-{home,landing,text,sections,motion}-{375,768,1440}.png`.

## Audience, job, constraints

Search visitor with images in hand, landing on Home or a keyword page: do the job on that page,
then trust it. Today's copy word for word, today's URLs, one h1. Lighthouse 100, WCAG 2.2 AA, focus
never under the sticky header, every duration a token. The tool only through `mount()`.

## Direction contract

THESIS: The page is the statement and the tool is its first entry. Intro, then the working tool at
full width, then every section as a ledger entry under a hairline. It refuses the category's
marketing page: a centred hero with two buttons, a product screenshot, a grid of icon cards.

OWN-WORLD: The approved tool world unchanged: dark ground, cyan acts and selects, green saved,
amber soon, 1 px hairlines, Atkinson Hyperlegible Next 800 for headlines and tabular figures, one
resting shadow on the tool's panel. The site adds a sticky solid header with a 2 px cyan current
bar, a sunken footer, a 28% label column, flat chips, notes and code blocks.

STORY: The visitor reads the h1 and lead, sees the tool right there, drops files or taps the
samples, watches the statement settle, downloads, and scrolls on to read why it is private; a drop
from deep in the page brings them straight back to the result.

FIRST VIEWPORT: 64 px header; intro row with the h1 (56 px) in the left 5/12 and the lead in the
right 7/12; the tool's panel from about 330 px down at 1080 px wide, goal band and the top of the
drop zone or ledger visible at 1440 x 900. Primary action: the tool's Choose files.

FORM: Demonstration run, structure 7 of my ranked 7 (the dealt lead; unattended, so built without
a decision page). seed:81895ae374d6577a. Signature interaction: the drop bar that rises while files
are dragged in with the tool off screen and carries the visitor back to the tool on drop.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Shad's approval of the comps (Task 2 step 3), and the assumptions numbered 5 to 12 in
  PRODUCT.md.
- The two other dealt structures (rate card under the tool; proof-first opener) are in the Task 2
  report if he wants another composition.
