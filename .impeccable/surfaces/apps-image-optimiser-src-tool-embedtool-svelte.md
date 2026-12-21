---
version: 1
slug: "apps-image-optimiser-src-tool-embedtool-svelte"
primary_target: "apps/image-optimiser/src/tool/EmbedTool.svelte"
related_targets: []
---

## Scope and mode

The image optimiser embed: the App section at the top of every scalir.org landing page (Task 7,
`apps/image-optimiser/src/tool/EmbedTool.svelte`). Operate surface inside a Persuade page; the page
around it is Plan 2's. Code-led (Operate).
Approved by Shad on 2026-12-09: the direction contract below, the comps
`design/comps/png/{embed-idle,embed-results,full-app}-{375,768,1440}.png`, and Atkinson
Hyperlegible Next as the one family. He also decided the never-bigger rule: when a goal picked the
format, a web-friendly original that would get bigger is kept ("Already small, kept as is"); when
the visitor picks the format, it is converted and shown as "N% larger".

## Audience, job, constraints

Search visitor with images in hand: pick a goal, drop files, download smaller files in under a
minute. Copy and structure from `docs/superpowers/specs/2026-12-09-mockup/Main.dc.html`. No h1 in
the tool. Every value from `src/tool/ui/tokens.css`.

## Direction contract

THESIS: The tool reads as a statement of what happened to your files. The recipe is one line in
numbers under the goal pills; results are a ledger where each file's before, after and saving line
up in tabular columns and the total under a rule counts down. It refuses the category default: a
giant dashed box with a spinner, then a grid of cards with percentages.

OWN-WORLD: Scalir's dark ground and panel, 1px hairlines for all structure (no nested boxes), one
shadow lifting the panel off the page. Cyan only for action, selection and progress; green only
on saved figures; amber only for Soon and warnings. Atkinson Hyperlegible Next throughout,
every figure in its tabular numerals. Raises: hairline structure (from design annual's
plate section); one colour, one job, and the recipe restated after every change (from terminal
yellow wayfinding); rows at one size, rank by weight and colour (from timetable slide rack);
fine-tune edits re-render the recipe and name example live (from variable font specimen).

STORY: The visitor reads "What are these images for?", picks a goal, sees the recipe in numbers,
drops files or tries the samples, watches each line settle with its saving in green, and
downloads the ZIP, with "0 bytes uploaded" beside the work the whole time.

FIRST VIEWPORT: Panel at the page's content width. Top band: question, five pills, recipe line.
Body: drop zone with "Drop images anywhere on this page", Choose files (primary, 48 px), Try with
sample photos, format list. Footer band: Save as segmented control, Fine-tune; right: 0 bytes
uploaded, Open full app. Results replace the body: status and total figure left, Add more and
Download all (ZIP) right, then the ledger with its total line.

FORM: Statement ledger, structure 7 of my ranked 7 (the dealt lead). seed:7253def6e4c9bfea

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- None for the direction: approved 2026-12-09 (see Scope and mode).
