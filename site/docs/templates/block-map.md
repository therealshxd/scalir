# {{NAME}}: block map

Phase 1 output: every section of the design mapped to the
boilerplate's blocks, collections and globals. **Shad approves this before
Phase 2 starts.**

Status: draft ({{DATE}})

## The boilerplate's blocks (src/blocks)

| Block | Use it for | Notes |
|---|---|---|
| TrustStrip | a row of icon + title + subtitle | |
| ServicesGrid | the services (full cards or compact list) | reads Services; leaves out the current service on service pages |
| StandardsGrid | standards or accreditations (cards or compact, with logos) | reads Standards & accreditations by `kind` |
| StatWithText | a big number beside a paragraph and link | |
| CardGrid | icon cards, checklists or numbered steps (2 or 3 columns) | titles become `h2` when the section has no heading |
| Statement | an icon, heading and short statement | |
| TeamGrid | team members with photos | reads Team members |
| CaseStudyCards / CaseStudyFeature | case studies | hidden by Site settings → Show case studies, or with nothing published |
| Testimonials | genuine reviews, with an honest empty state | never invented |
| ArticleCards | chosen posts or "coming soon" cards | |
| FAQ | questions chosen from the FAQs collection | each question on one page only; one FAQPage per page |
| ContactDepartments | one card per department | reads Site settings → Contact cards |
| EnquirySection | the enquiry form with intro | form builder form, the core's `FormRenderer` |
| CoverageMap | an OpenStreetMap area | |
| Map | heading and text beside a Google map: the office (Site settings → Company address) or any place | the maps module, hidden while Google Maps is off |
| JobListings / ApplicationSection | careers | reads Jobs; `/next/apply` |
| Content | rich text columns | legal pages |
| MediaBlock | an image inside post content | |

Heroes (`src/heros`): **home** (photo, title, tagline, links, optional form
panel) and **page** (eyebrow, title, lead, links, side panel: stat, info,
contact or image).

## Pages

For each page of the design, in order:

<!-- design:lovable -->
### Home `/` (`design/lovable/src/routes/index.tsx`)
<!-- /design -->
<!-- design:figma -->
### Home `/` (Figma frames: desktop <link>, phone <link>, from `design/figma.md`)
<!-- /design -->

| # | Design section | Block | Changes needed |
|---|---|---|---|
| 1 | | | |

### About `/about`

| # | Design section | Block | Changes needed |
|---|---|---|---|
| 1 | | | |

### Services `/services/[slug]`

| # | Design section | Block | Changes needed |
|---|---|---|---|
| 1 | | | |

### Contact `/contact`

| # | Design section | Block | Changes needed |
|---|---|---|---|
| 1 | | | |

## New blocks

| Block | Fields | Why an existing block can't do it |
|---|---|---|
| | | |

## Collections and globals

| Content | Where | Notes |
|---|---|---|
| Header navigation and button | Header global | |
| Footer links, strapline, legal links | Footer global | |
| Company details, contact cards, logo | Site settings | |

## Interactive parts (client components)

| Part | Notes |
|---|---|
| Header menu and mobile menu | `src/Header` |
| Enquiry and application forms | Turnstile or reCAPTCHA loads on first focus |

## Decisions for Shad

1.
