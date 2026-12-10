# {{Client name}}: Lovable prompts

From [brief.md](brief.md), {{date}}. Paste the prompts into Lovable one at a
time, checking the result before the next one. Keep the "Build rules" block
in prompt 1 exactly as it is: it keeps the design portable to the Payload
build. Put the logo (and any photos) into the Lovable project before prompt 1.

---

## Prompt 1: design system and home page

Build the website for **{{Client name}}**, {{one-sentence description: trade,
place, who they serve}}. Build the home page only. Other pages come later.
Links to them should already use their final URLs (listed below).

**Brand**
- Tone: {{tone}}. Audience: {{customers}}. Main action: {{call / enquire}}.
- Colours: {{brand colours or "take them from the uploaded logo"}}; {{dark or light}} theme.
- Fonts: at most two Google Fonts (one for headings, one for text).
- Photography: {{style}}. {{No people / no faces that look like staff}}.

**Pages and URLs** (for the menu and footer)
`/` · `/about` · {{`/services/<slug>` for each service}} · `/contact` ·
{{`/careers`}} · {{`/blog`}} · `/privacy-policy`

Services menu: a dropdown under "Services" listing:
{{service name — one-line summary, for each}}

**Home page sections, in order**
1. Hero: one photo, headline, one-line tagline, "{{primary action}}" and "Call {{main phone}}" buttons{{, optional enquiry form beside it}}.
2. {{e.g. a trust strip: 4 short points with icons}}
3. {{Services: a card per service linking to its page}}
4. {{Why choose us / standards and accreditations}}
5. {{Areas covered: map of {{area}}}}
6. Reviews: {{genuine reviews supplied: … / an honest empty state: "Reviews coming soon" with a link to leave one. Do not invent any.}}
7. FAQ: {{4–6 questions from the brief, or placeholders marked "Question to confirm"}}
8. Enquiry section: short intro and a form (name, email, phone, company, service, message).

Header: logo, menu, phone number, "{{primary action}}" button; a simple mobile menu.
Footer: short strapline, services links, page links, a contact block per
department ({{Enquiries: phone, email; Sales: …}}), legal links,
"© {{legal name}}", company number {{…}}.

**Build rules**
- British English throughout: spelling, £, dates like 14 October 2026, UK phone formats.
- Don't connect a database, authentication, Lovable Cloud or Supabase. Forms
  validate in the browser and show a thank-you message. They don't need to
  save anywhere.
- Never invent testimonials, star ratings, review counts, client names,
  statistics, years of experience or accreditations. Use only the facts in
  this prompt. Any case studies say "Illustrative example".
- Colours, radius and fonts as CSS variables in one stylesheet, and shared
  button styles. No one-off colours inside components.
- Build pages from a small set of reusable section types. A section style
  made once should be reusable on any page. Suitable types: icon cards (2 or 3
  columns), checklist, numbered steps, a big number beside text, a statement
  with an icon, service cards, logo grid, team grid, case study cards, articles,
  FAQ, contact cards per department, enquiry form, map, job listings,
  rich-text page.
- Keep the text for repeated items (services, FAQs, team, jobs, articles) in
  data arrays in one module, not repeated in JSX.
- Phone links use international format: `tel:+44…`. Emails use `mailto:`.
- Maps: an OpenStreetMap embed, not Google Maps.
- Accessibility: one h1 per page, headings in order, labels on every field,
  WCAG AA contrast, visible focus, alt text on every image, native
  `<details>` for FAQs.
- Speed: no carousels, autoplaying video, parallax or animation libraries.
  The hero is one optimised photo. Use a simple CSS dropdown for the menu,
  not a menu library.
- Every page works at 390px wide with no sideways scrolling.

---

## Prompt 2: about and service pages

Add the About page and the service pages, reusing the home page's section styles.

**About** (`/about`): {{story}}, {{standards / accreditations}}, {{team:
names and roles, or placeholders}}, and the enquiry section.

**Service pages** (`/services/<slug>`): one template, with the content for
every service in one data module. Each page: hero (service name, summary,
call and enquire buttons), what's included, who it's for, how it works
(numbered steps), {{an illustrative case study, labelled}}, FAQ, the other
services, and the enquiry section.

{{For each service: name, slug, summary, who it's for, included points, from the brief}}

---

## Prompt 3: contact{{, careers}}{{, blog}}

**Contact** (`/contact`): hero with the main phone number, a card per
department ({{…}}), the enquiry form, and the map of the area covered.

{{**Careers** (`/careers`): intro, why work here, job listings (title, location,
type, {{licence}} needed, closing date) with filters, and an application form:
name, email, phone, {{licence number}}, role, message, CV upload (PDF or Word).}}

{{**Blog** (`/blog`, `/blog/<slug>`): an index of article cards and an article
page. Three example articles on {{topics}}, marked as examples.}}

**Privacy policy** (`/privacy-policy`): a plain rich-text page with headings.

---

## Prompt 4: check and tidy

Check every page at 390px, 768px and 1440px. Fix sideways scrolling, overlapping
text and contrast problems. Make sure every link goes to a real page, the
mobile menu opens and closes, and forms show errors and the thank-you message.
Don't add new sections.
