# Scalir Roadmap

Where Scalir is headed. Scalir is, and will always be, a **free, private,
100% in-browser** image tool — every feature below runs locally on your device, with
no uploads, no account needed, and no server doing the work.

This is a living document: order and scope can shift based on feedback. Got an idea or a
format you need? [Open an issue](https://github.com/therealshxd/scalir/issues/new/choose).

You can also read this on the site: **[scalir.org/roadmap](https://scalir.org/roadmap)**.

**Status key:** ✅ Shipped · 🔜 Next · 📋 Planned · 🔬 Exploring

---

## ✅ Shipped — v1.0.x

- Bulk image optimisation entirely in the browser (no uploads, ever).
- Resize by longest side + compress under a target file size.
- Input: **JPG, PNG, WebP, AVIF, HEIC/HEIF, GIF, TIFF, BMP** · Output: **JPG, PNG, WebP, AVIF** (Auto or forced).
- One-click presets, ZIP download, save-straight-to-folder, PWA / offline use.
- Self-hosting via Docker, and desktop builds (Windows / Linux).

---

## ✅ v1.1 — Faster bulk *(shipped)*

- **Parallel processing** — uses all your CPU cores instead of one, so large batches
  finish dramatically faster.
- **Cancel a run** mid-batch (already-optimised images are kept).
- **Copy-through** — images already within your limits are copied untouched instead of
  being needlessly re-encoded.

## ✅ v1.2 — More formats *(shipped)*

- **AVIF in and out** — the modern web format, often noticeably smaller than WebP.
- **GIF, TIFF and BMP input** — bring in legacy and print-handoff files and re-export
  them as optimised web formats. (Animated GIFs use the first frame.)

## ✅ v1.3 — Web-design workflow *(shipped — one feature per release)*

- ✅ **Remembered settings** — your last-used settings (and custom presets, now with titles,
  descriptions, and at-a-glance settings previews) persist between visits, so repeat batches
  are one click. *(shipped in 1.3.1–1.3.2)*
- ✅ **Smarter output naming** — prefix *and* suffix, lowercase, slugify spaces, optional
  sequential numbering for clean, web-ready filenames. *(shipped in 1.3.3)*
- ✅ **Flexible resize modes** — exact width, exact height, percentage scale, or a common
  responsive width (multi-size/`srcset` export comes later). *(shipped in 1.3.5)*
- ✅ **Before/after preview** — preview each result with a before/after compare and tweak a
  single image's quality before saving the batch. *(shipped in 1.3.6)*
- ✅ **Preview before optimising & compare zoom** — preview any queued image *before* running
  the batch, optimise a single image on its own, and zoom/pan the compare up to 200%.
  *(shipped in 1.3.7)*

---

## ✅ v1.4: A new look, made for batches *(shipped)*

- **A new design**, shared with Shad Digital, in the tool, the full app and the website.
- **Say what your images are for** (website, email, social, smallest or best quality) and they start shrinking as soon as you
  add them.
- **The full app at [app.scalir.org](https://app.scalir.org)**: your queue, a before and after, and the settings side by side.
- **Made for big batches:** overall progress, sorting, and a filter for files that need attention.
- **No surprises on size.** A photo that was already well compressed now comes back smaller whenever a good smaller version exists.

Smaller improvements follow as 1.4.1, 1.4.2 and so on.

---

## ✅ v1.4.1: Compress PDFs *(shipped)*

- **Compress PDFs** in the full app and the desktop app. Pick what the PDF is for and its pictures
  shrink to suit, while text and links stay exactly as they were. Nothing is uploaded.
- **Password-protected PDFs** keep their password.

More PDF tools follow in 1.4.x: merge, split and reorder pages, PDF to images, and more.

---

## 🔜 v1.5: More PDF tools and optional accounts

- **PDF compression.** Shrink PDFs in your browser, the same private way as images. Nothing is uploaded.
- **Optional accounts.** On the hosted app, sign in to keep your presets and settings on every device.
  We'll store your settings, never your images or PDFs. The desktop and self-hosted versions have no
  accounts and collect nothing.
- **No account needed.** Everything Scalir does today stays free and works without signing in.
- **Beta first.** Both will be ready to try as a beta before the full release.

---

## 🔬 Exploring / later

- **More formats** — JPEG XL, and SVG optimisation (minifying vector markup).

---

## Privacy, by design

Because Scalir re-encodes from raw pixels, **metadata like EXIF and GPS is stripped
automatically** on export — nothing about where or how a photo was taken rides along to
your website. That stays true for every feature on this roadmap.

---

*Want something that isn't here? [Suggest a feature.](https://github.com/therealshxd/scalir/issues/new/choose)*
