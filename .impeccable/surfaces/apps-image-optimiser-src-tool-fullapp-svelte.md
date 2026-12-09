---
version: 1
slug: "apps-image-optimiser-src-tool-fullapp-svelte"
primary_target: "apps/image-optimiser/src/tool/FullApp.svelte"
related_targets: []
---

## Scope and mode

The full app at app.scalir.org, also the desktop app and the self-host image (Task 9,
`apps/image-optimiser/src/tool/FullApp.svelte`). Operate. Code-led.
Approved by Shad on 2026-12-09: the direction contract below, the comps
`design/comps/png/{embed-idle,embed-results,full-app}-{375,768,1440}.png`, and Atkinson
Hyperlegible Next as the one family. He also decided the never-bigger rule: when a goal picked the
format, a web-friendly original that would get bigger is kept ("Already small, kept as is"); when
the visitor picks the format, it is converted and shown as "N% larger".

## Audience, job, constraints

Returning batch users and visitors handed over from a landing page: work through a queue, check
quality image by image, tune size, format and names, download. Three panes and the settings groups
are pinned by the spec and `App.dc.html`; Donate sits directly left of Download all (ZIP).

## Direction contract

THESIS: A workbench whose settings pane reads as the recipe: "What they are for" is pinned open
at the top and every other group folds to its current value as a sentence in its header. The
queue is the embed's ledger in a narrow column; compare holds the centre. It refuses a wall of
form fields and an icon toolbar.

OWN-WORLD: The same Scalir dark world as the embed: sunken side panes, ground centre, hairline
dividers, cyan for action, selection and progress, green for saved figures, Atkinson Next with
tabular figures. Raises: one 4 px grid and one 48 px pane-header height so the three headers align (from
Crouwel grid specimen); totals in the top bar update in place without reflow (from split-flap
concourse); a small, fixed state vocabulary (from jet-age ticket wallet); queue figures in
aligned tabular columns (from timetable slide rack).

STORY: The visitor sees every file with its saving, selects one, drags the divider to judge the
result, adjusts quality for that image if needed, folds open a group to change the recipe, and
downloads; Donate is right there when it worked.

FIRST VIEWPORT: 56 px top bar: mark, Scalir, app.scalir.org, Images / PDFs (soon) switch,
totals, Donate then Download all (ZIP). Below: queue 320 px left, compare centre (frame, divider
with handle, Original and output labels, range slider, facts row), settings 360 px right. At 768
the settings pane drops below; at 375 the panes stack (queue, compare, settings).

FORM: Recipe-summary settings, structure 5 of my ranked 7 (the dealt lead). seed:d171a8b47b4afe64

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- None for the direction: approved 2026-12-09 (see Scope and mode).
