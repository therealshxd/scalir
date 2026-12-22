---
name: Scalir
description: Free, private, in-browser bulk image optimiser. The tool is the page.
colors:
  ground: "#0a0a0f"
  sunken: "#0d0c14"
  panel: "#110f1b"
  hover: "#171424"
  raised: "#1f1b30"
  line: "#2e2842"
  control-border: "#8d84a6"
  text: "#f5f3f8"
  muted: "#c3bbdc"
  accent: "#7959ec"
  accent-hover: "#5636d6"
  accent-ink: "#ffffff"
  iris: "#a797ff"
  iris-light: "#c9bfff"
  selected-wash: "#21133a"
  ok: "#38c172"
  ok-text: "#4ade80"
  ok-wash: "#12301f"
  warn: "#f6c343"
  warn-wash: "#2e2614"
  error: "#ef5350"
  error-text: "#ff8a80"
  error-wash: "#3a1618"
typography:
  display:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  heading:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
  lead:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  small:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0.01em"
  figures:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.25
  total:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.25
  hero:
    fontFamily: "Manrope, Inter, system-ui, sans-serif"
    fontSize: "3.5rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, Liberation Mono, monospace"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  xl: "20px"
  pill: "999px"
spacing:
  3xs: "2px"
  2xs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
  4xl: "96px"
components:
  button-primary:
    backgroundColor: "#ffffff"
    textColor: "#0a0a0f"
    rounded: "18px 0"
    height: "44px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "#a797ff"
  button-secondary:
    textColor: "{colors.text}"
    rounded: "18px 0"
    height: "44px"
    padding: "0 18px"
  pill:
    textColor: "{colors.text}"
    rounded: "14px 0"
    height: "44px"
    padding: "0 18px"
  pill-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
  segment-selected:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.accent-ink}"
  input:
    backgroundColor: "{colors.ground}"
    textColor: "{colors.text}"
    rounded: "{rounded.sm}"
    height: "44px"
  dropzone:
    backgroundColor: "{colors.sunken}"
    rounded: "{rounded.lg}"
  badge-saved:
    backgroundColor: "{colors.ok-wash}"
    textColor: "{colors.ok-text}"
    rounded: "{rounded.pill}"
---

# Design System: Scalir

The visual system for the image optimiser's two surfaces (the embed on every scalir.org landing
page, and the full app at app.scalir.org, the desktop app and the self-host image) and for the
Payload site around the embed (Plan 2). Product truth lives in `PRODUCT.md`; per-surface direction
contracts in `.impeccable/surfaces/`.

**Sources of truth.** `design/tokens.json` (W3C Design Tokens 2025.10, three tiers) is normative.
`apps/image-optimiser/scripts/tokens-css.mjs` (`npm run tokens`) generates
`apps/image-optimiser/src/tool/ui/tokens.css`: `--sc-*` custom properties on `.scalir-tool`, semantic
and component tiers only, primitives resolved to literal values, component tokens as `var()` of
semantic ones. Components read `--sc-*` variables and never a literal colour, size or duration.
The frontmatter above is the same palette in the DESIGN.md format for tools that read it.

Token names in this file are tier-less paths: `text.muted` is `semantic.text.muted` in the JSON and
`--sc-text-muted` in CSS; `pill.bg-selected` is `component.pill.bg-selected` and
`--sc-pill-bg-selected`.

## Overview

**Creative North Star: "The statement".** Scalir tells you what happened to your files, in numbers,
like a well-set bank statement: the recipe in one line, then every file on its own line with
before, after and saving lined up in columns, and the total under a rule. The dark ground and the Scalir mark are the incumbent identity and stay; the palette and type
are now Shad Digital's (brand v2.4: Ink, Night, Royal, Violet, Iris, Paper; Manrope and Inter), so
Scalir and shad.digital read as one family. Scalir keeps its own name and mark.

The embed is an Operate surface inside a Persuade page: the landing page around it may persuade
(Plan 2), the tool itself behaves like a working instrument. The full app is Operate throughout.
Ambition shows as precision: aligned figures, one shadow, colour that does a job.

**Key Characteristics:**

- Dark, cool ground with three surface steps; structure from 1px hairlines, never nested boxes.
- Violet means "act, selected"; Iris is the same job as text and edges, and the bar that is filling. Green means "saved". Amber means "soon or careful".
  Red means "failed". Nothing else is coloured.
- Two Shad Digital faces: Manrope for headings and the running total, Inter for words, controls and
  figures; every figure in tabular numerals.
- Controls are the standard ones (buttons, pills, segmented control, inputs, range, disclosure),
  44 px tall, with a 2 px Iris focus ring.
- Motion only reports state: rows arrive, bars fill, the total counts down. All of it off under
  reduced motion.

## Colors

Restrained strategy on a tinted dark ground: neutrals carry the surface, one accent carries action,
and three state colours each own one meaning. The physical scene decides dark: people reach the
tool from search on laptops and phones, often in the evening, and the incumbent brand is dark; the
photos they drop read best on a dark neutral surround.

### Primary

- **White and Iris** (`action.button`, `action.button-hover`): the primary button on dark, as the brand guide sets
  (white with Ink text, Iris when hovered). Secondary buttons are a 2px white outline that fills white.
- **Violet** (`action.primary`, #7959ec): the selected goal pill and format
  segment, the drop zone's drag-over edge. Text on it is white (`text.on-action`, 4.7:1), and it
  holds 4:1 against the page and panel surfaces (3.7:1 on Night, the selected row, which meets the 3:1 boundary rule). Royal (#5636d6) is the hover fill: too dark to be an edge
  on dark (2.6:1), so it is never the only mark of state.
- **Iris** (`text.link` #a797ff, 8:1 on Ink): links, quiet actions, `border.selected`, filling
  progress bars. `text.link-hover` and `border.focus` are Iris light (#c9bfff).
- **Night** (`surface.selected`, #21133a, the pack's Night): the selected queue row and the drop zone while
  files are dragged over it.

### Secondary

- **Saved Green**: `state.done` (#38c172) fills finished bars and the privacy line's dot;
  `text.ok` (#4ade80) sets saved figures and percentages; `surface.ok` (#12301f) is the saved badge
  ground.

### Tertiary

- **Amber** (`state.warn`, #f6c343): the "Soon" tag and warning icons only. Warning notices sit on
  `surface.warn` (#2e2614) with primary text.
- **Red** (`state.error`, #ef5350) for error icons, the invalid input border and the one
  destructive button ("Clear the queue" in its confirmation dialog: `state.error` ground with
  `text.on-warn`, hovered to `text.error`); error text is `text.error` (#ff8a80) because the
  incumbent red is too dark for text on raised surfaces.

### Neutral

- **Ground** `surface.ground` #0a0a0f (Ink): the landing page and the full app's centre pane.
- **Sunken** `surface.sunken` #0d0c14: the embed's bands, the drop zone, the full app's side panes
  and top bar.
- **Panel** `surface.panel` #110f1b: the embed panel.
- **Hover** `surface.hover` #171424 and **Raised** `surface.raised` #1f1b30: hover, pending badges,
  chips.
- **Hairline** `border.subtle` #2e2842: decorative dividers between bands, rows and panes. Never the
  edge of a control.
- **Control edge** `border.control` #8d84a6: the boundary of every input, secondary button, pill,
  segmented control and the drop zone (3:1 or better on every surface).
- **Text** `text.primary` #f5f3f8 and **Muted** `text.muted` #c3bbdc (9:1 or better everywhere).
- **Disabled** `text.disabled` #8d84a6: disabled controls only, exempt from contrast.

### Named Rules

**The One Job Rule.** Each colour owns one meaning: violet and Iris act and selects, green has saved, amber
warns, red failed. A colour never decorates. If a new element wants colour, it must be one of those
four states.

**The Mark Rule.** The mark's own gradient (recoloured from cyan to Iris, same shape) exists only inside the Scalir mark
(`apps/image-optimiser/public/pwa-192.png` and its siblings). No gradient text, gradient buttons or
gradient backgrounds.

**The Hairline Rule.** Lines that separate (`border.subtle`) are decorative and may be faint. Lines
that bound something you can press or type into use `border.control` and meet 3:1.

### Contrast pairs

Checked by `apps/image-optimiser/test/tokens.test.ts`, which reads the table between the markers
below and computes each ratio from `design/tokens.json`.

**Format** (keep it parseable): one Markdown table between `<!-- contrast-pairs:start -->` and
`| `site-header.text` | `site-header.bg` | text | Site nav links |
| `site-header.text-current` | `site-header.bg` | text | The current nav link |
| `site-header.current-bar` | `site-header.bg` | boundary | The 2 px bar under the current nav link |
| `site-footer.title` | `site-footer.bg` | text | Footer column titles |
| `site-footer.link` | `site-footer.bg` | text | Footer links |
| `text.link-hover` | `surface.sunken` | text | Hovered footer link |
| `text.link-hover` | `surface.ground` | text | Hovered link on the page |
| `code.text` | `code.bg` | text | Code blocks |
| `code.comment` | `code.bg` | text | Comments in code blocks |
| `chip.text` | `chip.bg` | text | Format chips, inline code |
| `note.text` | `note.bg` | text | Note section |
| `note.icon` | `note.bg` | boundary | The note's info icon |
| `badge.progress.text` | `badge.progress.bg` | text | Roadmap "In progress" badge |
| `drop-bar.text` | `drop-bar.bg` | text | The drop bar |
| `drop-bar.border` | `surface.ground` | boundary | The drop bar's edge |
| `text.muted` | `card.bg` | text | Download card metadata |
<!-- contrast-pairs:end -->`; columns Foreground, Background, Kind, Use; the first two cells are
tier-less token paths in backticks (semantic, else component; both must be opaque colours); Kind is
`text` (4.5:1), `large text` (3:1, 24 px and up, or 18.66 px bold and up) or `boundary` (3:1, control
edges, focus rings and state graphics). Every semantic `text.*` colour except `text.disabled` must
appear as a foreground at least once. Add a row whenever a new foreground and background meet.

<!-- contrast-pairs:start -->
| Foreground | Background | Kind | Use |
|---|---|---|---|
| `text.primary` | `surface.ground` | text | Page and centre pane text |
| `text.primary` | `surface.sunken` | text | Bands, drop zone, side panes |
| `text.primary` | `surface.panel` | text | The embed panel |
| `text.primary` | `surface.raised` | text | Chips, pending badges |
| `text.primary` | `surface.hover` | text | Hovered rows and controls |
| `text.primary` | `surface.selected` | text | Selected queue row, drag-over drop zone |
| `text.primary` | `surface.warn` | text | Warning notice |
| `text.primary` | `surface.error` | text | Error notice |
| `text.muted` | `surface.ground` | text | Secondary text on the page |
| `text.muted` | `surface.sunken` | text | Recipe line, summaries, format list |
| `text.muted` | `surface.panel` | text | Before figures, status line |
| `text.muted` | `surface.raised` | text | Pending badge |
| `text.muted` | `surface.hover` | text | Summaries on hovered rows |
| `text.muted` | `surface.selected` | text | Before figure in a selected row |
| `action.button-text` | `action.button` | text | Primary button |
| `action.button-text` | `action.button-hover` | text | The same, hovered |
| `surface.ground` | `text.primary` | text | Hovered secondary button |
| `text.on-action` | `action.primary` | text | Selected pill and segment |
| `text.on-warn` | `state.warn` | text | The Soon tag |
| `text.on-warn` | `state.error` | text | Clear the queue, the destructive button in its dialog |
| `text.on-warn` | `text.error` | text | The same, hovered |
| `text.link` | `surface.ground` | text | Links on the page |
| `text.link` | `surface.panel` | text | Fine-tune |
| `text.link` | `surface.sunken` | text | Add files, quiet actions in bands |
| `text.link-hover` | `surface.panel` | text | Hovered link |
| `text.ok` | `surface.ground` | text | Saved figure in the compare pane |
| `text.ok` | `surface.sunken` | text | Saved figure in the queue |
| `text.ok` | `surface.panel` | text | Saved figure in the ledger |
| `text.ok` | `surface.ok` | text | Saved badge |
| `text.ok` | `surface.selected` | text | Saved figure in a selected row |
| `text.warn` | `surface.panel` | text | Warning words in the ledger |
| `text.warn` | `surface.warn` | text | Warning notice heading |
| `text.error` | `surface.panel` | text | Error row in the ledger |
| `text.error` | `surface.sunken` | text | Field error under a fine-tune input |
| `text.error` | `surface.error` | text | Error notice heading |
| `text.error` | `surface.raised` | text | Error inside a chip |
| `badge.pending.text` | `badge.pending.bg` | text | Waiting and working badges |
| `badge.soon.text` | `badge.soon.bg` | text | Soon tag |
| `compare.label-text` | `compare.label-bg` | text | Original label on the image |
| `compare.label-after` | `compare.label-bg` | text | Output label on the image |
| `input.text` | `input.bg` | text | Typed values |
| `ledger.before` | `panel.bg` | text | Before column |
| `ledger.after` | `panel.bg` | text | After column |
| `border.control` | `surface.ground` | boundary | Inputs on the page and centre pane |
| `border.control` | `surface.sunken` | boundary | Controls in bands and side panes |
| `border.control` | `surface.panel` | boundary | Controls on the embed panel |
| `border.control` | `surface.hover` | boundary | Hovered pill |
| `button.line` | `surface.panel` | boundary | The hover line round a button |
| `button.line` | `surface.sunken` | boundary | The same, in a band or top bar |
| `border.focus` | `surface.ground` | boundary | Focus ring |
| `border.focus` | `surface.sunken` | boundary | Focus ring |
| `border.focus` | `surface.panel` | boundary | Focus ring |
| `border.selected` | `surface.sunken` | boundary | Selected queue row edge |
| `action.primary` | `surface.panel` | boundary | Selected pill and segment fill edge |
| `action.primary` | `surface.sunken` | boundary | Selected segment in a band |
| `dropzone.border-active` | `dropzone.bg-active` | boundary | Drop zone while dragging |
| `progress.fill` | `progress.track` | boundary | Bar while working |
| `progress.fill-done` | `progress.track` | boundary | Bar when done |
| `border.error` | `surface.sunken` | boundary | Invalid input edge |
<!-- contrast-pairs:end -->

### Buttons and the hover line

Buttons are shad.digital's own (brand pack v2.4; `src/tool/ui/tool.css` holds the recipe). On a pointer that
hovers, a 2px Iris line with one cut draws round the button in `duration.line` (600 ms) and goes back in
`duration.line-back` (450 ms); its icon moves 4 px (a download arrow 2 px down); pressing eases it to 97%.
Pills and the segmented control wear the line on their own edge. Text actions draw a cut rule under
themselves. Touch screens get no line, disabled buttons draw nothing, and with reduced motion the line
appears at once and nothing moves. The focus ring is separate and always shows.

### Light roles for the site

`design/tokens.json` holds a second set, `semantic-light`, with the same role names as the dark
`semantic` set. The generator writes the dark set to the tool's stylesheet (`.scalir-tool`), and to
the site's `scalir-tokens.css` it writes the light set on `:root` and the dark set again on
`.sd-on-dark` and `.sc-on-dark`, with every component token redeclared in each block. Light: Paper
ground (#f5f3f8), sunken #ece8f5, white panel, Ink text, muted #625e78 (5:1 or better on every light
surface), Royal links and action fills with white text (7.3:1), Deep on hover, control edge #7b7595
(3:1 on every light surface), hairline #e0dbee, green #17653a for saved text, amber #7a4f00, red
#b3261e. `test/tokens.test.ts` computes these pairs from the JSON, as it does the dark table.

## Typography

**Two Shad Digital faces:** Manrope (variable 200 to 800) for headings, pane and group titles, the
running total and the brand name; Inter (variable 100 to 900) for text, controls and figures. Both SIL
OFL 1.1, self-hosted from `design/fonts/` (latin subset, 24 KB and 48 KB woff2, licences beside
them). Decided by the brand (Shad Digital v2.4), which supersedes the 2026-12-09 choice of Atkinson
Hyperlegible Next below; that rationale is kept for the record.

**Why these faces** (Shad Digital brand v2.4, 2026-12-21). Scalir and shad.digital are one family,
so the tool speaks in the brand's own voices: Manrope for the few places that announce (the drop
zone line, group and pane titles, the running total, "Scalir"), Inter for everything read or
compared. Inter carries true tabular figures (`font-variant-numeric: tabular-nums`), so before,
after and saving columns still line up without a third voice. The earlier choice, Atkinson
Hyperlegible Next (approved 2026-12-09 for its unambiguous I, l, 1 and O, 0), was dropped for brand
unity, not for a fault; Inter's `l` and `I` are close, so file names stay in semibold and the
facts rows never rely on one letter. Manrope sits at `letter-spacing: 0` with a little extra word
spacing (0.06em): at its default tracking its word gaps closed up at 16 to 24 px.

**Loading.** `@font-face` with `font-display: swap`, the latin `unicode-range`, Inter at weight
100 to 900 and Manrope at 200 to 800. `Inter Fallback` and `Manrope Fallback` are local Arial
resized with `size-adjust`, `ascent-override` and `descent-override` (Next.js's published figures
for the two fonts; not re-measured here), so the swap does not move the drop zone. The full app
preloads both files; the embed carries them inside its bundle. About 72 KB of woff2 in all, up from
34 KB.

### Hierarchy

| Role | Token | Size | Weight | Line height | Use |
|---|---|---|---|---|---|
| Hero | `font.size.hero` | 56 px (3.5rem) from 1024 px; 44 px, then 32 px under 600 px | 800 | 1.1, tracking -0.02em | The h1 on Home and landing pages (site only). Never inside the tool. |
| Display | `font.size.display` | 44 px (2.75rem), 32 px under 600 px | 800 | 1.1, tracking -0.02em | The h1 on text pages (site only). Never inside the tool. |
| Heading | `font.size.heading` | 24 px (1.5rem) | 700 | 1.25 | Drop zone heading, landing h2 |
| Title | `font.size.title` | 20 px (1.25rem) | 700 | 1.25 | The two dialog titles: the embed's compare dialog (`ui/Compare.svelte`) and "Clear the queue?" (`full/QueuePane.svelte`) |
| Lead | `font.size.lead` | 18 px (1.125rem) | 600 | 1.5 | "What are these images for?", landing lead (400) |
| Body | `font.size.body` | 16 px (1rem) | 400; 600 for names and labels | 1.5 | Everything read, every control |
| Small | `font.size.small` | 14 px (0.875rem) | 400 to 600 | 1.45, tracking 0.01em | Metadata, badges, the format list, summaries. Never prose. |
| Figures | `font.family.text` with `tabular-nums` | 16 or 14 px | 600 | 1.25 | Sizes, dimensions, percentages, numeric inputs |
| Total | `font.size.total` | 32 px (2rem) | 700, `tabular-nums` | 1.25 | The running total; step numbers on the site |
| Code | `font.family.code` at `font.size.body` | 16 px | 400 | 1.5 | Site code blocks and inline code only |

**Documented exception: pane titles.** The full app's pane titles (Queue, Settings, the selected
file's name) are Body at 700 (16 px), not Title. Rank comes from the 48 px header band
(`size.pane-header`) and its rule, as in the approved comps, not from size.

Ratio about 1.125 to 1.25 between steps, fixed rem sizes inside the tool (no fluid type). Prose on
the landing page sits at 16 to 18 px, 50 to 75 characters a line (`max-width: 65ch`).

**Display face:** Manrope, on the site and in the tool (the site now loads it through its own next/font).
**Code** is the one place a monospace is functional: commands and config must keep their spacing
and copy exactly. It is the platform's own monospace (`ui-monospace` and fallbacks), so nothing is
downloaded, and it never sets figures.
`font-variant-numeric: tabular-nums` on any figure set in Next. `text-wrap: balance` on headings,
`pretty` on prose.

### Named Rules

**The Figure Rule.** Every number a visitor compares (bytes, pixels, percentages, counts in the
total) is set with `font-variant-numeric: tabular-nums` at semibold, so columns align and totals
change without the line jumping. Units ("MB", "px") stay in the same run at the same weight.

**The 16 px Floor.** Anything a visitor reads to act is at least 16 px. 14 px is for metadata that
repeats something already said, or is a quiet secondary link ("by Shad Digital").

## Layout

**Spacing scale** (4 px base): `space.3xs` 2, `space.2xs` 4, `space.xs` 8, `space.sm` 12, `space.md`
16, `space.lg` 24, `space.xl` 32, `space.2xl` 48, `space.3xl` 64 px. Tight inside groups (8 to 12),
generous between them (24 to 32), more above a heading than below it.

### The embed

`.scalir-tool` is a size container (`container-type: inline-size`): it adapts to the section it is
placed in, not the viewport. Max width 1080 px, centred by the page.

- **Wide (860 px and up):** bands padded `space.lg` 24 px. Pills in one row. Footer band: Save as
  and Fine-tune left, Launch full app (a secondary button, full width on a phone) right, and the converted tally between them (see "Converted tally"). Ledger as five columns: thumbnail
  and name, Before, After, Saved, actions.
- **Medium (560 to 859 px):** pills wrap if they must; the footer band wraps its right group below.
  Ledger columns File, Before, After; the saving moves under the After figure ("77% smaller", small,
  green) and Compare and Download become 44 px icon buttons with accessible names.
- **Compact (under 560 px):** bands padded `space.md` 16 px. Pills wrap; the segmented control
  scrolls horizontally inside its own frame if it must (it fits at 343 px). Ledger rows become two
  lines: thumbnail and name across the full width, then "1.77 MB to 418 KB, 77% smaller" with the
  two 44 px icon buttons at its right. The column header row is hidden. Download all (ZIP) is full
  width.

Order in every state: goal band, body (drop zone or results), footer band, fine-tune (when open).
The tool never renders an `h1`; the page owns it.

### The full app

Viewport-based, the app owns the window. Order, top to bottom: the top bar, the **purpose band**, the
work.

- **The purpose band (all sizes):** "What are these images for?", the five pills and the recipe in
  numbers, in one row where there is room, directly under the top bar. It is the one decision that
  changes every result, so it comes before the work and never sits in a rail or a sheet. On a phone
  the recipe sentence hides once files are on screen (the numbers are in the settings sheet).
- **Three panes (1120 px and up):** top bar `size.bar` 56 px; queue 296 px left, compare fluid
  centre, settings 384 px right. The three pane headers are `size.pane-header` 48 px tall so their
  rules align. Panes scroll independently below the bands. **With nothing added the queue column is
  not shown**: the drop zone takes the centre and fills it, with the settings beside it.
- **Two columns (720 to 1119 px):** queue 280 px left, compare right; settings below both, full
  width. The top bar drops the "app.scalir.org" label and wraps totals to a second line.
- **Stacked (under 720 px):** top bar (mark, "by Shad Digital", Donate; the totals line), the purpose
  band, then queue (three rows tall at most, the rest scrolls inside it), compare, in that order;
  with nothing added, the drop zone first. **The actions are a fixed bar at the foot of the screen**
  (Settings, Save all to folder as an icon where supported, Download all (ZIP) as the primary), so
  the main action never scrolls away; with nothing added it holds only Settings. **Settings open as
  a sheet** that rises from the foot (a native modal `dialog`, Done to close, Escape and the
  backdrop too), not as a block a thousand pixels down the page.

## Elevation & Depth

Depth is mostly tonal: ground, sunken, panel, raised, each a step lighter. Hairlines separate.

- `shadow.raised`: `0 24px 64px -16px rgba(0,0,0,.55)`. The embed panel lifting off the landing
  page. The only shadow at rest anywhere.
- `shadow.overlay`: `0 8px 24px rgba(0,0,0,.45)`. The compare handle, the compare dialog and the
  "Clear the queue?" dialog.

### Named Rules

**The One Shadow Rule.** One resting shadow per page, on the embed panel (on the site, the App
section; download cards, notes and code blocks are flat; the drop bar's `shadow.overlay` is
transient). Rows, pills, panes and
cards are flat; hairlines and tone do the separating. No glow, no coloured shadow, no glass.

## Shapes

Gently rounded, consistent by size: `radius.sm` 6 px (inputs, thumbnails, segment insets),
`radius.corner` 18 px (buttons: the S corner, top left and bottom right only, never all four), `radius.md` 10 px
(notices, code), `radius.lg` 14 px (drop zone, compare frame, and the S corner of small buttons, pills and the
segmented control),
`radius.xl` 20 px (the embed panel), `radius.pill` (goal pills, badges, tags). Nested radii step down
so inner corners sit concentric with outer ones.

## Components

Every interactive component has default, hover, focus-visible, active, disabled, loading and error
states. Measurements below are tokens; build from them, never from the numbers.

### Goal pills

The question "What are these images for?" (lead, 600) then five pills in a `role="group"` with
`aria-label="What are these images for?"`: Website, Email, Social, Smallest, Best quality. Each is a
`button` with `aria-pressed`. Height `pill.height` (44 px), S corner, 1px `pill.border`, body
600. Selected: `pill.bg-selected` fill and `pill.text-selected` text, border the same violet. Hover:
`pill.bg-hover`. Under the pills, the recipe line in `text.muted`: the goal name in
`text.primary` 600, then `describeSettings` ("Up to 1000 px, under 0.5 MB each, saved as WebP.").
The recipe line re-renders after every change, including fine-tune edits.

### Format segmented control

"Save as" label (small, muted) then one bordered group (`role="group"`, `aria-label="Save as"`) of
five `aria-pressed` buttons: Auto, JPG, PNG, WebP, AVIF. Height `segmented.height` 44 px, S corner
on the group, 1px `segmented.border` dividers between segments. Selected segment:
`segmented.bg-selected` with `segmented.text-selected`. Segments are at least 48 px wide.

### Drop zone

In the body of the idle embed: `dropzone.bg` with a 1px dashed `dropzone.border`, radius lg,
vertical padding `space.2xl`. Centred: upload icon (24 px stroke icon, Iris), "Drop images anywhere on
this page" (heading), "They start shrinking the moment they land." (body, muted), then Choose files
(primary, `size.control-lg` 48 px), Choose folder… where supported, and Try with sample photos
(secondary), then the accepted formats (small, muted) and the privacy line (a green dot, "Nothing is uploaded. Your images stay on this device.", small muted), so the claim sits where the files go in, not only in the footer's live "0 bytes uploaded". In the full app the zone fills the centre pane while the queue is empty. Dragging files
anywhere over the page: `dropzone.bg-active`, solid `dropzone.border-active`, heading changes to "Drop
to start". The zone is a real `label`/`input type=file` pair, usable from the server-rendered HTML.

### Result rows with progress (the ledger)

Results replace the drop zone. A header row in small muted text (File, Before, After, Saved), then
one row per file in queue order, separated by `ledger.rule` hairlines. No boxes around rows.

- Thumbnail 48 x 36 px, radius `ledger.thumb-radius`, `object-fit: cover` (real image, decoded
  preview).
- Name: output name in body 600 (`scaled_lake-autumn.webp`), ellipsis on overflow, original name
  below in small muted.
- Before in figures `ledger.before`; After in figures `ledger.after` once done. Under the name,
  the original name and dimensions ("lake-autumn.jpg, 3600 × 2400 to 1000 × 667") in small muted.
- Progress: a 4 px bar (`progress.height`) under the After and Saved cells, `progress.fill` while
  working, settling to `progress.fill-done` over `duration.slow`, then fading out; the row keeps a
  hairline.
- Badge: Waiting / Working (`badge.pending`), then "77% smaller" (`badge.ok`). A file that failed
  shows the reason in `text.error` and how to fix it ("Could not read this HEIC. Try exporting it as
  JPG.").
- Actions: Compare and Download, secondary small buttons with text labels on wide containers: 44 px
  by default, 36 px only under `(pointer: fine)`. On medium and compact containers they are 44 px
  icon buttons with accessible names.
- A file that failed shows a quiet picture glyph in place of the thumbnail (never the browser's
  broken-image mark), a verdict of "Could not read" or "Not supported", the reason and fix in
  `text.error`, and no Compare or Download buttons. If nothing produced output, the total figure
  is left out.
- While a batch runs, the total row reads "So far, 1 of 3 images" instead of "Total", because files
  still working count at their original size.
- Loading: before a file is decoded the row renders at final height with a sunken thumbnail and a
  0% bar. No spinner.

### Totals

Above the ledger, left: the status line (small, muted: "4 images done, 74% smaller in total" or
"Working on 3 of 4, on your device") and the total at `font.size.total`, 700, tabular: "3.24 MB to 0.85 MB",
"to" in body muted, the after figure in `text.ok`. Right: Add more (secondary) and Download all (ZIP)
(primary), Save all to folder where supported. Under the last row, a total line under a
`ledger.total-rule` rule repeats Before, After and Saved in figures at 700. The after figure counts down to
its new value over `duration.count` with `easing.out` each time a file lands; it is an `aria-live`
polite region announcing the final total only.

### Converted tally

Where the "0 bytes uploaded" status used to be. One sentence in `text.muted`, small: "You've converted
**3.7 MB** of images for free using Scalir!", the amount in `text.primary`, tabular. It is the total
original size of the images this browser has converted, kept in `localStorage` under its own key
(`scalir:converted:v1`), on the device only: it is in no analytics event and not in the hand-over.
Each file in a queue counts once, when its batch ends and it came out OK; a re-run with another
purpose or format, a per-image quality and a failure add nothing. Units: MB (0.1 to 1023), then GB.
At zero nothing shows, and the room is already there, so nothing jumps when it first appears.
It is plain text, not a live region: a screen reader is not told mid-batch.

- **Embed:** in the footer band. Wide (860 px and up): between the controls and Launch full app,
  right-aligned. Medium and narrow: a row of its own under the controls, one line high (two on a
  phone; two or four more with the sign-up sentence), reserved from the start.
- **Full app:** the last block of the settings column (and under the page on a phone, above the fixed
  bar's padding). The top bar keeps its totals ("3 images, 2.78 MB to 1.56 MB") and nothing else.
- **Sign-up sentence:** "Want more stats? Sign up for an account and store your settings across
  devices!", with "Sign up for an account" as a link. Accounts are planned for v1.5, so it is built and
  switched off: the address is the build-time setting `VITE_SIGNUP_URL`. Empty (the default) means the
  sentence is not in the bundle at all; the desktop app never shows it whatever the build says; the
  self-host image is built without it. The link opens in a new tab; it sends no event.

### Fine-tune sentences with inline inputs

Opened by the Fine-tune disclosure (quiet link button, `aria-expanded`, "Fine-tune" / "Hide
fine-tune"). Four sentences, body size, each a `label` wrapping its input so the sentence is the
label: "Fit within [1000] px on the longest side", "Keep each file under [0.5] MB", "Never let quality
drop below [Good | Better | Best]" (a small segmented control, 36 px on fine pointers, 44 px on
coarse), "Start file names with [scaled_], for example scaled_my-photo.webp". Inputs: `input.bg`,
1px `input.border`, radius sm, height 44 px, tabular figures for numbers, right-aligned, width fitted to the value (6ch to 8ch).
Invalid: `input.border-error` and a line under the sentence in `text.error` saying what to type; the
last valid value stays in use.

### Full app top bar

`topbar.bg`, 56 px, hairline under it. Left: the mark (24 px) and "Scalir" (Manrope, 700) as one link
"Back to scalir.org", then "by Shad Digital" (small, muted, a quiet link to https://shad.digital in
a new tab; the family line, the only place the Shad Digital name appears in the tool, and never in the
embed), then, from 1600 px, "app.scalir.org" in small muted. Then the tool switch, **Images | PDFs** (`.sc-seg--sm`, `aria-pressed`;
it only appears once the PDF tool exists, never as a disabled "Soon" control). It keeps `?tool=pdf` in the
address. The PDF tool is the same workbench: its own queue, the purpose pills ("What is this PDF for?":
Email, Website, Print, Smallest, with the recipe saying the pixels per inch), page 1 before and after side
by side in the centre instead of the slider, and no settings column. A file with a password gets a password
box in the centre pane. From 1.4.2 a job switch starts the purpose band (Make smaller, Organise pages, Protect and clean; see
"PDF jobs and Organise pages"), `?job=` joins `?tool=pdf` in the address, and the totals line and the one
primary action follow the job. Files dropped go to the tool that takes them, with a notice when some went to the
other one. Centre: totals, "4 images, 3.24 MB to 0.85 MB", figures tabular (no "0 bytes uploaded": the privacy promise is the drop zone's line, and the tally has its own place).
Right, in this order: **Donate** (a quiet button with a heart in `text.link`, muted text, opens PayPal in a
new tab, `rel="noreferrer"`; no longer a bordered button, so it does not weigh as much as the
export actions), **Save all to folder** (secondary, folder icon, only where the browser can write
to a folder, `data-track="save-folder"`) and **Download all (ZIP)** (primary,
`data-track="download-zip"`; both off until there are finished files and nothing is running). Under
720 px: row one is the mark, "by Shad Digital" and Donate; row two the totals; then Download all at
the full width, with Save all to folder under it. The visually hidden h1 lives inside the bar's
`header`, so every landmark owns its heading. Not sticky over content.

### Queue pane

`pane.bg`, header "Queue" (pane title, body 700) with the count in muted figures, then "Add files"
and "Clear" side by side (both quiet; Clear's accessible name is "Clear the queue"). The queue column is not shown at all while the queue is empty. Clear asks first in the "Clear the queue?" dialog
(below); there is no undo afterwards. Rows are buttons in a roving-tabindex list (`aria-current` marks the selected one):
48 x 36 thumbnail, name (body 600, cut in the middle so the extension always shows: `FileName`; the full name is in the text and the title), then a two-cell line in small text: the figures
("1.77 MB to 418 KB", muted, tabular) left and the saving in a right-aligned tabular column, "45%" in
`text.ok` with " smaller" visually hidden for screen readers. Word states ("Waiting", "Working" as a
pending badge; "Already small, kept as is"; errors) take the full line under the figures. Hover `queue.item.bg-hover`;
selected `queue.item.bg-selected` with a 1px `queue.item.border-selected` edge. A working row carries
the 4 px progress bar along its bottom. From three files up a tools row sits above the list: **Sort** (Order added, Biggest saving, Smallest saving, Largest file, Name) and, only when something failed or came out larger, **Needs attention N**, which shows just those rows and reads "Show all" while on. Sorting changes only the order shown; the selection and every number stay with the file. Rows use `content-visibility: auto`, and the arrow keys follow the order shown. The pane ends with "Drop more images anywhere" in a dashed
`border.control` box, and Stop under it while a run is going. Save all to folder lives in the top
bar (the fixed bar under 720 px).

### Clear the queue dialog (full app)

Clear in the queue header opens a native `dialog` with `showModal()`, the second modal in the
system (Shad's call, 2026-12-10): clearing drops every result, and a confirmation replaces the
earlier inline "Queue cleared. Undo" notice. Panel ground, `panel.radius`, `shadow.overlay`,
backdrop `surface.ground` at 85%, 448 px wide at most, `space.lg` padding (`space.md` under
560 px). Title "Clear the queue?" (Title, 20 px, 700), then in `text.muted`: "This removes all N
images and their results. Your original files aren't affected." (for one image: "This removes 1
image and its result. Your original file isn't affected."). Actions, right-aligned (sharing the
width under 560 px): **Cancel** (secondary, focused when the dialog opens) and **Clear the queue**
(the destructive button: `state.error` ground, `text.on-warn` text, `text.error` on hover).
Cancel, Escape and a press on the backdrop leave the queue as it is and put focus back on Clear;
confirming empties the queue and puts focus on Add files, since Clear is then off.

### Before/after compare with divider

Centre pane on `surface.ground`. Frame radius `compare.frame-radius`, image `object-fit: contain`
over a checkerboard of `media.checker-a` and `media.checker-b` (transparent PNGs; the same
12 px checkerboard sits behind transparent thumbnails). The checkerboard is the one repeating
pattern allowed: it means "transparent", it is never decoration. The original on
the left of the divider, the output on the right. Divider: 2px `compare.divider` line with a 40 px
round handle (`compare.handle`, chevrons in `compare.handle-icon`, `shadow.overlay`). The handle is
the control, with nothing under the frame: `role="slider"`, "Before and after divider", values 0 to
100 with `aria-valuetext` "Showing 50% original". It takes focus (the 2px `focus.ring` with its
`focus.offset`), and Left and Right or Down and Up move it by 5, Page Down and Page Up by 10, Home
and End to 0 and 100. Its target reaches 44 px (`size.control-md`) around the 40 px circle. At the
far ends the handle stops short of the frame's edge so it and its ring are never clipped; the line
still goes all the way. Dragging the handle grabs it where it is. A press anywhere else on the
picture (or a tap, on touch) moves the divider there, so one pointer never has to drag (WCAG
2.5.7). The frame keeps `touch-action: pan-y`: a sideways drag moves the divider, a vertical swipe
scrolls the page. Labels on the image: "Original, 1.77 MB" in
`compare.label-text` and "WebP, 418 KB" in `compare.label-after`, both on `compare.label-bg` chips,
radius sm. Below: a facts row (Dimensions, File size, Quality used, This image only: Adjust quality)
separated by hairlines, not boxed.

In the full app the pane header holds the selected file's name (the pane title, body 700, ellipsis),
"N of M" in small muted figures and a quiet Download button (44 px). "Adjust quality" in the facts
row is a quiet disclosure that opens the per-image quality controls and "Use this quality".

### Compare dialog (embed)

In the embed, Compare on a ledger row opens a native `dialog` opened with `showModal()` (the page
behind is inert, focus cannot leave it, Escape and the backdrop close it). It is one of the two
modals in the system (the other is the full app's "Clear the queue?" confirmation), because the
embed has no pane to show a large before and after in. Panel ground, `radius.xl`
(`panel.radius`), `shadow.overlay`, backdrop `surface.ground` at 85%. Head: "Compare" plus the output
name as the Title (20 px, 700, ellipsis) and a 44 px close button. Then the compare frame, a three-cell
facts row (Original, Optimised, Format) separated by hairlines, the quality control, and actions: Use
this quality (primary), Reset and Close (secondary).

### Settings groups

`pane.bg`. Each group is a disclosure: a full-width `button` with `aria-expanded`, the group name
(body 700, `settings.group.title`) and, when closed, its current value as a sentence
(`settings.group.summary`, small): "Up to 1000 px, under 0.5 MB", "WebP, never below Good",
"scaled_lake-autumn.webp", "2 saved". A chevron rotates over `duration.fast`. Groups are separated
by `settings.group.rule`. "What they are for" (the goal pills) is open by default; Size, Format and
quality, File names and My presets fold. Inside, controls use the same pills, segmented controls,
sentences and checkboxes as the embed (checkbox 20 px with a 44 px label target).

### Notices

Inline, never modal: `notice.warn` or `notice.error` ground, radius md, 20 px icon in
`notice.*.icon`, text says what happened and what to do ("1 non-image file ignored."; "Your files
stay here. Add them again in the full app.").

### Focus and targets

- **Focus:** every interactive element shows `:focus-visible` as a 2px `focus.ring` outline with a
  2px `focus.offset`, following the element's radius. Never removed, never replaced by colour alone.
  Nothing sticky may cover a focused element (WCAG 2.4.11); the full app's top bar is not sticky
  over scrolling panes, and the landing page's sticky nav (Plan 2) must use `scroll-padding-top`.
- **Targets:** main controls (pills, segments, buttons, inputs, the drop zone action) are
  `size.control-md` 44 px or more. Dense controls may be `size.control-sm` 36 px on
  `(pointer: fine)` only: ledger Compare and Download, small buttons, notice links, the compact goal
  pills and resize-by pills, the quality segments in Fine-tune and settings, and the top bar's tool
  switch (34 px plus its 1 px borders). Every one of them is 44 px on touch. The compare handle is
  drawn at 40 px with a 44 px target everywhere. Nothing is smaller than `size.target-min` 24 px, with spacing so 24 px
  circles do not overlap.
- **Names:** every input has a label (the sentence or a visible label); every icon-only button and
  link has an accessible name.
- **Browser surfaces:** `::selection` in `surface.selected` with `text.primary`; `accent-color`
  violet on checkboxes and range; `caret-color` violet; thin scrollbars in `border.subtle` on
  `surface.sunken`.

### Motion

| Token | Value | Use |
|---|---|---|
| `duration.instant` | 80 ms | Hover colour |
| `duration.fast` | 150 ms | Press, toggles, chevrons, focus |
| `duration.base` | 220 ms | A row arriving (6 px rise and fade), a fold opening |
| `duration.slow` | 400 ms | A bar settling from progress to done |
| `duration.count` | 400 ms | The total counting down |
| `easing.out` | cubic-bezier(0.16, 1, 0.3, 1) | Arrivals and counts |
| `easing.standard` | cubic-bezier(0.2, 0, 0, 1) | State changes |

Motion reports state and nothing else: no entrance choreography on load, no hover lifts, no
parallax. Bars animate `transform: scaleX`, not width.

**The Reduced Motion Rule.** Every transition and animation reads its time from a `--sc-duration-*`
variable. Under `@media (prefers-reduced-motion: reduce)` the generated `tokens.css` sets every
`--sc-duration-*` to `0ms`, so the whole tool goes still at once: rows appear, bars jump, the total
shows its final value. No component may hard-code a duration.

### PDF jobs and Organise pages (1.4.2)

The PDF side has three jobs, not three tabs and not fifty tools, behind one switch at the **start of the
purpose band** (the first decision, under the top bar, never in a rail or a sheet):

| Job | Short label under 560 px | What lives there |
|---|---|---|
| Make smaller | Smaller | Compress; the four purpose pills (1.4.1) |
| Organise pages | Pages | Merge, reorder, rotate, delete, extract, split, PDF to images (1.4.2) |
| Protect and clean | Protect | Passwords, redaction, hidden details (a placeholder, "Coming in the next update", until it is built) |

The switch is a `.sc-seg` (`aria-pressed`, `role="group"` named "What do you want to do?"). The buttons'
accessible names are always the full labels; only the visible text shortens. The address is
`?tool=pdf&job=smaller|pages|protect`. Dropped PDFs never change the job, except while the Images tab is
showing: they go to the PDFs tab on the job last used. The one cross-job promotion is the **merge
nudge**: dropping 2 or more PDFs in Make smaller adds a quiet action to the notice, "2 PDFs added. Want
one file instead? **Put them together in Organise pages**". The other is after a download from Organise
pages: "Saved merged.pdf, 42 pages, 1.2 MB." with **Make it smaller** (adds the saved files to the
compressor's list as new files) and **Keep editing**. A notice can carry quiet action buttons and an
expiry (Delete says "2 pages deleted. **Undo**" for 8 seconds).

**Files cross jobs one way.** Files added in Make smaller are laid out in Organise pages the first time
it is opened after they arrived (each once, so removing one there keeps it removed). Files dropped in
Organise pages are not compressed behind the person's back.

**Top bar by job.** `primaryLabel` and `primaryHidden` change the one primary. Make smaller: "Download all
(ZIP)". Organise pages: the totals line is "42 pages in 1 file" and the primary follows Save as:
**Download PDF**, **Download 3 PDFs (ZIP)** or **Download images (ZIP)** ("Making the PDF…" while it
builds, with the thin run bar on the bar's foot); Save to folder where supported. Protect and clean:
no primary yet.

**Organise pages is a workbench in the 1.4.1 mould**: the queue pane (titled "Files", each file with its
page count and a Remove button; hovering or focusing a file outlines its pages in the grid, so the list
is the legend) and the centre pane, no settings column. The person edits **one document made of page
references** ("page 7 of file B, turned 90 degrees, with a cut before it"). Nothing is rewritten until
Download, so every edit is instant and undo is cheap. Dropped files append their pages in the order
dropped, with a notice and **Go to them**.

**The toolbar** sticks to the top of the centre pane's own scroll container (never the page; under 1120
px, where the page scrolls, to the top of the window), and every card sets `scroll-margin-block-start` to
the toolbar's height so a focused card is never hidden under it (WCAG 2.4.11). Row A with nothing
selected: Select (All, None), Pages [3-7, 10] with Select, Size (S, M, L: cards 104, 148, 220 px wide,
16 px gap), Go to page. Row B: Save as (One PDF, Several PDFs, Images) and "Saving all 42". With pages
selected row A becomes their actions as a `role="toolbar"` (one tab stop, Arrow keys between buttons):
"3 selected", Rotate left, Rotate right, Delete, Earlier, Later, **Extract these**, More, Clear
selection. Under 660 px of pane width the actions are 44 px icon buttons with accessible names, except
Delete, which keeps its word. Under 720 px they are a fixed bar at the foot of the screen that replaces
the Download bar while pages are selected (Clear selection brings it back), with the rarer actions in
**More**, an inline tray above the bar (`aria-expanded`, not a modal): Move to start, Move earlier,
Move later, Move to end, Move to position, Split before here, Save only these, Select all. The select
tools sit behind "Select pages" on a phone.

**Cards.** White paper (`radius.sm`, hairline edge), the number under it in figures, and the source file's
name (middle-cut `FileName`) only when 2 or more files are in the document. A card is at least 44 px
wide. States by shape and weight, not colour alone: rest hairline; hover `border.control`; **selected** 2 px
`border.selected` plus `surface.selected` behind the card plus a **tick badge** (20 px, `action.primary`)
top left; focus the 2 px focus ring with its offset; **turned** paper drawn turned with a "90°" chip bottom
right, so the state is stated and not only drawn; **dragging** the carried cards at 45% opacity, a fixed
label "Moving 3 pages" at the pointer, and a 3 px `drop-bar.border` bar between cards; **cut** (split
before) a 3 px bar on the leading edge and "Part 2" with a scissors above the card; **loading** a sunken
skeleton at the page's own proportions, no spinner; **failed to draw** a page glyph and "No preview", and
the page still moves, turns and saves. Pictures are drawn by the PDF worker at 320 px on the long side,
one batch of up to 24 pages at a time, newest request first; about 300 pictures are kept.

**Reordering never needs a drag (WCAG 2.5.7).** Pointer drag starts after 6 px and carries the whole
selection when the pressed card is selected; the grid scrolls near its edges. On touch a press of 400 ms
starts the drag, so a swipe still scrolls. Everything is also a button (Earlier, Later, Move to start,
Move to end, Move to position [n]) and a key (Alt + Arrow moves the selection one place, or one row for
Up and Down; Alt + Home and Alt + End to the ends). A polite live region says "Page 5 moved to position 2
of 42." or "3 pages moved. They are now pages 1 to 3."

**The grid for keyboards and screen readers.** `role="listbox"`, `aria-multiselectable`, named "Pages,
42"; each card `role="option"` with `aria-selected` and one roving tab stop. A card's name is "Page 3 of
42. From report.pdf, page 7. Turned 90 degrees. Selected. Part 2 starts here." (parts that do not apply
are left out); the picture is `alt=""`. Keys: Arrows move focus (up and down by a row); Home, End; Page
Up, Page Down a screenful; Space toggles; Shift + Arrow extends; Ctrl or Cmd + A selects all; Escape
clears the selection; Delete or Backspace delete (the focused page when nothing is selected); R and Shift + R
turn right and left, only while a card has focus (not global, so WCAG 2.1.4 is met); Enter opens a large
preview of the page inline above the grid with Previous, Next and Close (not a modal; Escape closes
it); Ctrl or Cmd + Z undoes, with Shift or Ctrl + Y redoes. Focus after Delete goes to the card now
at the same place, or the last; after Undo to the first restored card.

**Many pages.** Up to 1,500 pages every card is in the page (so select all, counts and roving focus
work) and only the pictures are on demand, within about three screens of the view; the cards use
`content-visibility: auto` with a fixed intrinsic size. Above 1,500 pages the grid is row-windowed:
only the rows near the view are in the page, with spacers of the right height, and Go to page and End
scroll to the card before focusing it. The cards have fixed sizes so the rows can be placed by arithmetic.
The most pages laid out at once is 1,500 on phones and tablets and 5,000 elsewhere (a guess until a
device trial gives the number); a larger file is refused with the number in the message. The last Size
choice is kept in `localStorage` (`scalir:pages-size:v1`).

**Save as and Result.** Save as changes only what Download builds, never the grid. One PDF is
`merged.pdf` when 2 or more files were added, otherwise `{name}-edited.pdf`. Several PDFs is a ZIP of
`{name}-part-1.pdf` and on (one PDF when there is only one part). Images is a ZIP of
`{name}-page-001.jpg` and on, numbered by the page's place in the new document. Under the toolbar a
settings group, **Result**, says it in one sentence when closed ("One PDF, 42 pages, merged.pdf"), and
holds the file name, **Pages to save** (All 42 pages, or Only the 5 selected; this is how a range is
extracted, and Extract these sets it and moves focus here), the parts ledger and the quick cuts for
Several PDFs (Every [n] pages, One PDF for each file you added, One page each, After pages [12, 30], or
Split before here on a card), and for Images the Images tab's own goal pills and "Picture format"
control (the same settings, said in one sentence), with the longest side from the goal. Auto and AVIF
save JPG, and the sentence says so. There is no page-size control.

**What a merge keeps, said plainly.** Before saving, the Result group says: each page keeps its own
size; text, fonts and pictures are copied, not redrawn; links, comments, bookmarks and form fields come
along for the pages they belong to, and a link or bookmark to a page that was left out is removed. Not
carried over: the reading-order tags, custom page numbers, attached files, scripts, layers, named
destinations and, when files are merged, their titles and authors; a signature cannot survive any
change. After saving, the list from the engine for those very files (what was kept, what was not)
stays under the group, and the done notice says how many things could not be kept.

**Undo.** Each edit (delete, rotate, move, cut, add file, remove file) is a step of 100 holding page
references only. Undo and Redo are quiet icon buttons in the pane head whose names change ("Undo delete
3 pages"; "Nothing to undo", `aria-disabled`). **Start again**, a quiet action in the pane head while there is
anything to undo, asks once inline in the notice ("Put everything back as it was? **Start again** or
**Keep editing**") and then puts every page back as added. A browser "Leave page?" prompt, and in the
desktop app the same through the window's close request ("You have changes to your pages that are not
saved. Close anyway?"), appear only while the document differs from the last save (or, before a save,
from the files as added): not after a clean download, not for files only added, and not after undoing back.

**States.** Empty: the drop zone, "Drop PDFs to put their pages in order", the queue column hidden.
Reading: "Reading your PDFs, on your device", rows say Reading. Making the file: the primary reads
"Making the PDF…", a bar at the foot of the toolbar fills, and edits wait until it ends. Refused files
never enter the grid and say why in the first sentence, with the original left alone: a password gets
the unlock form (the password stays in memory, the new file has none); a signed file asks **Use it
anyway** (the signature is removed on saving) or **Leave it out**; a file locked by its author, a damaged
file, or one too big for the device says why and can be dismissed. Zero pages left: "No pages left.
Undo, or add more files."

**Not built as drawn in the plan.** Hover quick actions (Rotate, Delete) on cards are left out: a
control inside an option of a listbox is not a valid pattern, and the toolbar and keys cover them. The
scissors on a focused card is the "Split before here" action in More. Pinch to zoom is not built (Size is
the control). New `thumb.*` tokens were not added: the cards use `surface.selected`, `border.selected`,
`border.control`, `border.subtle` and `drop-bar.border` as they are.

## The site (Plan 2)

The Payload site at scalir.org around the tool: Home, the eight convert and compress landing
pages, and the text pages (Features, Self-hosting, Download, About, Roadmap, Privacy). A
Persuade surface; the tool inside it stays the Operate instrument above. Comps:
(website repository) `design/comps/site-{home,landing,text,sections,motion}.html`, rendered to
`design/comps/png/site-*-{375,768,1440}.png` (`site-text` is `/self-hosting`; `site-sections`
holds the download cards, roadmap groups and note with today's Download and Roadmap copy).
Direction contract: `.impeccable/surfaces/site-src-app-frontend-slug-page-tsx.md`.

**Thesis: the page is the statement, the tool is its first entry.** Every page opens with its
intro and then, on Home and every landing page, the working tool at full content width: the
visitor can do the job inside the first viewport at 1440 x 900 (the goal band and the top of the
drop zone, or of the ledger, are above the fold) and within one scroll on a phone. Below the tool
the page reads like the ledger it just produced: each section is an entry under a hairline, its
heading in a left label column, its content in the right. No hero illustration, no screenshot of
the product standing in for the product, no grid of icon cards. The world is the approved one,
as the tool's, in the brand's light dress (see "Light roles for the site" below): Paper ground and
Ink text for reading, the hero, footer and statement panels dark (`sd-on-dark`), Royal for act and
select on light, green for saved, amber for soon, hairlines, Manrope and Inter, one resting shadow
(the tool's panel).

### Layout and rhythm

- **Width:** content `size.content` (1080 px) centred with `space.lg` gutters (`space.md` under
  600 px). The embed already uses the same width, so the tool's edges line up with every rule on
  the page.
- **Breakpoints (viewport):** wide 1024 px and up, medium 600 to 1023, compact under 600. The
  tool keeps its own container queries.
- **Page intro:** breadcrumb (sub-pages only), then on wide viewports a two-column row: h1 in the
  left 5/12, lead in the right 7/12, tops aligned. It reads as a statement's heading and
  particulars, and saves the 90 px a stacked lead would cost, which is what keeps the tool in
  the first viewport. Medium and compact stack them. Padding `space.2xl` above, `space.xl` below
  (`space.xl` and `space.lg` on compact).
- **App section:** full content width, never inside a prose column or a label grid. An optional
  tool note sits above the panel in `text.muted` body. `section.gap` below it.
- **Entries (every other section):** a grid of the label column (28%) and the content column,
  gap `space.2xl`, a 1 px `section.rule` across the full width on top, `space.xl` of padding under
  the rule. The label column holds the h2 and its optional sub line (`text.muted`) and is sticky
  below the header (`top: size.site-header + space.lg`) while a long entry scrolls. Medium and
  compact viewports put the label above the content. A section with no heading (Home's steps, the
  text page's image and note) spans both columns.
- **Rhythm:** `section.gap` (96 px, `space.4xl`) between entries on wide and medium,
  `section.gap-compact` (64 px) on compact. More space above a rule than below it, always.
- **Prose measure:** 65ch, body 16 px at 1.5. Tables, code, cross links and feature cards may use
  the whole content column.
- **Close:** a text page may end on a closing row under a `section.rule-strong` double rule (the
  ledger's total line at page scale): one sentence left, one action right.

### Site header

Sticky, `site-header.height` 64 px, `site-header.bg` (solid ground, never glass). Left: the mark
(28 px) and "Scalir" (title size, 800) as one link home. Then the nav, right-aligned: Image
optimiser, PDF compressor with the `badge.soon` "Soon" tag (links to the roadmap until the tool
exists), Features, Roadmap, Download; links are body 600 in `site-header.text`, the current one in
`site-header.text-current` with a 2 px `site-header.current-bar` along the header's bottom edge
(`aria-current="page"`, or `"true"` for the section a landing page belongs to). Then "Open full
app" (secondary button with the external icon, opens app.scalir.org). At the top of the page the
bottom edge is transparent; once the page scrolls it shows a `site-header.border` hairline.
Under 1024 px the nav folds into a 44 px Menu icon button (`aria-expanded`, accessible name
"Menu") beside Open full app; the menu opens as a full-width panel under the header with the same
links at 48 px rows, closes on Escape and on a link, and returns focus to the button.
`html { scroll-padding-top: calc(size.site-header + space.md) }` so no focused element or anchor
target is ever hidden under the header (WCAG 2.4.11).

### Site footer

`site-footer.bg` (sunken), a `site-footer.border` hairline on top, `space.2xl` padding. Wide: a
brand block (mark, Scalir, "Scalir · private & free · open source · no uploads" in muted) and four
columns, as today's footer groups them: Product (Features, Roadmap, Self-hosting, Download,
About), Convert (the five convert pages), Compress (the three compress pages), Legal (Privacy).
Column titles small 600 in `site-footer.title`, sentence case, no tracking or capitals; links body
in `site-footer.link` at 32 px rows (24 px targets with spacing), `text.link-hover` underlined on
hover. Medium and compact: the brand block across the top, then two columns. A base row under a
hairline: "Built by Shad · MIT licensed". Columns render from the Pages collection's footer
group, so a new landing page joins its column without a code change.

### Section types

Every section type in Task 5, in the entry grid unless noted. Copy and images come from the CMS.

- **Page intro:** breadcrumb (small, muted, the chevron icon turned right, current page as text
  with `aria-current`), h1, lead (lead size, 400, `text.muted`, `<strong>` in primary 600). h1 at
  `font.size.hero` (56 px) on Home and landing pages, `font.size.display` (44 px) on text pages,
  44 px on medium and 32 px on compact everywhere. One h1 per page.
- **App:** the tool, as approved. See the embed above.
- **Text:** h2 and sub in the label column; rich text in a 65ch column; an optional image above
  the text at the content column's width, radius `radius.lg`, 1 px `border.subtle`, caption small
  muted. A proof image may use the compare frame's look (divider, handle, "Original, 1.77 MB" and
  "WebP, 418 KB" chips) when it is a real before and after of a sample photo; it is still an image,
  not a control. Optional buttons under the text (`space.lg` above).
- **Steps:** an ordered list of 3 or 4 columns (auto-fit, 200 px minimum), each under a
  `section.rule-strong` rule: the number in `font.size.total`, 700, tabular, `text.muted` (the
  order carries information, so numbering is allowed here and only here), title body 700, text
  muted. One column on compact.
- **Fact table and comparison:** a real `<table>`. Column headers body 700 over a
  `section.rule-strong` rule, rows separated by `section.rule` hairlines, no zebra, no boxes.
  Row headers (`th scope="row"`) 600, cells primary 400. Comparison is the same table with
  Scalir's column second and the verdict as body text under it; no colour marks the winner.
  Overflow scrolls inside its own wrapper.
- **Cross links:** a two-column list (one on compact) of 72 px rows under hairlines: label in
  `text.link` 700, blurb muted, a chevron at the right. The whole row is the link; hover underlines
  the label in `text.link-hover`.
- **Feature cards:** not cards: two columns (one on compact) of hairline-topped entries, h3 at
  title size, text muted with inline links. No icons, no boxes, no shadows.
- **Note:** `note.bg`, 1 px `note.border`, `note.radius`, a 20 px info icon in `note.icon`,
  text primary, 72ch at most. Neutral information only; warnings use the tool's notices.
- **Formats:** two rows, Input and Output (body 700 in an 88 px column), each a wrap of chips
  (`chip.bg`, `chip.text`, `chip.radius`, 600); "Auto or forced" as a quiet chip in muted text.
  An optional fine-print line under it.
- **Code:** `code.bg`, 1 px `code.border`, `code.radius`, `code.font` at body size (16 px, the
  floor), 1.5 line height, comments in `code.comment`, horizontal scroll inside the block. A Copy
  button (secondary, 36 px on fine pointers, 44 px on touch) sits top right; after a copy it reads
  "Copied" with a check icon for 2 s, announced by a polite live region. No colour change. Inline
  code uses the chip colours.
- **Download cards:** one per platform, side by side (stacked on compact): `card.bg`, 1 px
  `card.border`, `card.radius`, `space.lg` padding, flat. OS name at title size, caption body,
  formats and versions small muted, then the primary Download button (full width on compact).
- **Roadmap:** one entry per status, in this order: Shipped (`badge.ok`), In progress
  (`badge.progress`: the selected wash with link-coloured text, meaning "in progress"), Next
  (`badge.soon`, amber "Soon"; the PDF compressor lives here) and Later (`badge.pending`). The
  badge rides on the h2. Items are hairline rows: name 700, description muted, the version
  ("Shipped in 1.3.6") right-aligned in small tabular muted.
- **FAQ:** native `details` and `summary` rows under hairlines, the question an h3 at body 700
  inside the summary (min 56 px), a chevron in `text.muted` that turns over `duration.fast`; the
  answer muted, 65ch. The first item may start open. Answers are in the DOM when closed.
- **Buttons in sections:** primary for the page's one main action (back to the tool), secondary
  for everything else. Never two primaries in one row.

### Site motion

One authored sequence, "the drop lands", and otherwise only state. Nothing animates on load:
the first viewport is static, so it paints fast and stays still while it is read.

1. **The drop lands** (the focal sequence, frames in the website repository, `design/comps/site-motion.html`). The tool
   already takes files dropped anywhere on the page. When files are dragged into the window while
   the App section is out of view, a drop bar rises from the bottom edge (`drop-bar.*`,
   `shadow.overlay`, `radius.lg`, 640 px wide at most): `translateY(100%)` to 0 and opacity 0 to 1
   over `duration.base`, `easing.out`, carrying the tool's own words, "Drop to start" and "They
   start shrinking the moment they land." It has `pointer-events: none` and never handles the drop
   itself. It lowers over `duration.fast` when the drag leaves or the files drop. On the tool's
   `track('images-added')` callback (part of the `mount()` contract), if the App section is out of
   view, the site scrolls it to the top of the viewport (`scrollIntoView`, smooth; the header
   offset comes from `scroll-padding-top`). Focus is not moved; the tool's status line is already a
   polite live region. Then the tool's own motion plays: rows arrive, bars settle, the total counts
   down. Why: a visitor reading the FAQ can act without scrolling back to find the tool, and sees
   the result of their own action.
2. **Header hairline:** fades in over `duration.fast` once the page has scrolled.
3. **Menu:** opens with an 8 px drop and fade over `duration.base` (`easing.out`), closes over
   `duration.fast`.
4. **FAQ:** the chevron turns over `duration.fast`; the answer opens over `duration.base` with
   `interpolate-size: allow-keywords` on `::details-content` where supported (instant elsewhere).
5. **Feedback:** link and button colours over `duration.instant`; Copy to Copied swaps with no
   movement.
6. **Anchors:** "Compress images now" and similar links to `#tool` scroll smoothly.

Not used: scroll-triggered section reveals, staggered card entrances, hover lifts, parallax,
autoplaying demos. Every duration is a `--sc-duration-*` token, so under
`prefers-reduced-motion: reduce` all of them are 0 ms: the drop bar appears and goes in place, the
scroll jumps (`behavior: 'auto'`), the menu and FAQ open at once, and the tool's rows appear with
their final figures. Nothing that carries meaning is lost: the bar, the scroll and the live region
still happen.

### Site imagery

Real material only: the bundled sample photos (`apps/image-optimiser/samples/`), real screenshots
of the shipped tool, and before and after pairs made by the engine from those photos. The old
site's illustrations in `apps/image-optimiser/public/img/` (gradient tiles, mock windows with a
"Run" button) belong to the discarded look and are not carried over. Every image has alt text,
width and height, `loading="lazy"` below the fold and never on the first viewport. A screenshot of the
app gets a phone-width capture under 600 px (`<picture>`), since a desktop capture shrunk to
343 px is unreadable.

## Revision: Shad Digital brand and a usability pass (2026-12-21)

Critique of the previous build (screenshots in `~/.cache/scalir-review/app/before/`), the problems that
were real, and what shipped:

1. **Brand.** Cyan and slate gave way to the Shad Digital palette (tokens above) and Manrope with
   Inter. The mark kept its shape and took Iris; the favicon set, PWA icons and Apple touch icon were
   recoloured to match the site's.
2. **Failures read as success.** A broken file showed a broken-image glyph, live-looking Compare and
   Download buttons, "0.00 MB to 0.00 MB" and a vague "Not done". Now: glyph, no buttons, no total,
   a plain verdict and reason; the full app's pane gives the failure an icon, a heading and the fix.
3. **Mobile results buried the main action.** At 375 px the embed stacked three full-width buttons
   above the list, Download last. Download all is now first, Add more and Save all to folder share a
   line under it. The full app's top bar does the same, and Donate no longer competes with the export.
4. **Partial totals looked final** while files were still running ("9% smaller"). The ledger's total
   row now says "So far".
5. **The empty full app was a small box in a void.** The drop zone now fills the centre pane.
6. **The privacy claim was a small footer line.** It now also sits in the drop zone.
7. **Facts row** put "3600 × 2400 to 1920 × 1280" on two ragged lines; the new size now starts its
   own line, and "Adjust quality" no longer breaks.
8. **Landmarks.** The full app's h1 sat outside any landmark; it is in the header.

## Revision 2: layout against the Wave 4 research (2026-12-21)

The Notion page is "Wave 4: UI/UX foundations". The points that bear on this tool are: one job per
page (section 12.3) and "core settings first, advanced behind More options" (section 5); "every empty
state is a prompt with one obvious action" and time to first outcome (section 7); a bottom bar for the
thumb on phones, 49% one-handed and about 75% thumb-driven (section 5); target size, focus not
obscured by sticky bars (section 2); plain words in the user's terms (section 8); skeletons over
spinners (section 6). For each main task, what the research says, what the first pass did, and what
changed:

1. **First visit (drop, choose purpose, get files).** Research: one obvious action per empty state;
   the one decision first; fewest steps to the first outcome. First pass: purpose was a group in the
   right rail (on a phone, below the whole queue and photo); three export buttons showed disabled on
   an empty screen; the drop zone was a small box with the queue and settings panes empty around it.
   Now: the purpose band sits under the top bar at every size; the empty screen shows the drop zone
   (filling the pane, one primary, Choose files) and the settings beside it, with no queue column and
   no disabled export buttons; dropping still starts at once, so the path is drop, optionally one
   pill, Download all.
2. **Returning batch of 50 or more.** Research: show what changed and one next action; progressive
   disclosure; skeleton rows at final height. First pass: a flat list, no way to find failures or the
   best savings, progress visible only per row. Now: overall progress ("Working: 12 of 60 done" and a
   thin bar on the top bar's foot); Sort and Needs attention above the list; the first file shown is
   one that worked, not a failed one that sorted first; rows are `content-visibility: auto`. Measured
   with 60 generated images and 2 broken files: done in about 12 s, worst frame gap 50 to 70 ms, the
   list scrolls instantly (1440 and 375).
3. **Checking one photo.** Research: the product's proof is the real result, and real content beats
   chrome. Kept: the before/after compare with the divider as the centre, facts in one hairline row,
   per-image quality behind "Adjust quality". Changed: the photo is limited by the column's width, not
   its height, so it already takes the full column; the queue column is 24 px narrower and the settings
   rail starts with Size open instead of five folded groups, so the dead space under the photo now
   holds useful controls beside it, not blank.
4. **Phone.** Research: bottom bar for the top actions, core first and advanced behind a disclosure.
   First pass: Download all scrolled away; settings about 1,000 px down. Now: a fixed action bar
   (Settings, Save to folder where supported, Download all) and the settings as a modal sheet; the
   purpose pills stay on the page.

Also: the disabled "PDFs Soon" control left the top bar; exactly one primary action shows in each
state (Choose files while empty; Download all once there are results, disabled while running).
No after-download prompt was added (Shad is deciding).

Not changed, and why: the ledger, the recipe line, the compare slider, the settings groups' content
and the dialog all match the research already (plain sentences, 44 px targets, no spinner, reduced
motion).

Not changed, and why: the three panes, the ledger, the compare slider, the recipe line and the
settings groups already met the research (core first, progressive disclosure, empty states with one
obvious action, 44 px targets, reduced motion) and the codecs and features are untouched.

## Do's and Don'ts

### Do:

- **Do** read every colour, size and duration from `--sc-*` variables; run `npm run tokens` after
  editing `design/tokens.json`.
- **Do** show real numbers: before, after, percentage, dimensions, from the engine.
- **Do** use the real sample photos (`apps/image-optimiser/public/samples/`) wherever an image is
  shown in docs, screenshots and empty states.
- **Do** keep the core controls (goal, format, drop) first and everything else behind Fine-tune or
  in the full app.
- **Do** write copy in British English, sentence case, no em dashes, in the visitor's words.
- **Do** keep the tool high: on Home and every landing page the App section follows the intro
  directly, inside the first viewport on desktop.
- **Do** prefix every class `sc-`; the old site's global classes (`.section`, `.card`, `.wrap`,
  `.cta`, `.grid`) are off limits.

### Don't:

- **Don't** use gradients anywhere but the mark, or gradient text, glass, glow or coloured shadows.
- **Don't** box rows in cards or nest cards; separate with hairlines.
- **Don't** use a spinner for loading; render rows at their final size.
- **Don't** use colour as decoration; each colour is a state.
- **Don't** add a third face, or a monospace for figures; tabular numerals do
  that job.
- **Don't** put an eyebrow label above a heading or number sections 01 / 02 / 03 (the Steps
  section's numbers are the one exception: the order is the content).
- **Don't** put the App section inside a prose or rich-text column, or a label grid.
- **Don't** animate sections into view on scroll or on load; the site's one authored motion is
  the drop landing.
- **Don't** use the old site's illustrations or a picture of the tool where the tool itself can
  be on the page.
- **Don't** open a modal for anything the tool does except the embed's compare dialog and the full
  app's "Clear the queue?" confirmation (added at Shad's request, 2026-12-10); notices and
  disclosures are inline.
