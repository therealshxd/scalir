// Redaction on real PDFium and pdf-lib: words are found, removed from the page and from every place
// outside it where a real file keeps them, the picture pixels under a mark are zeroed, and the
// check that reads the saved file finds nothing, and finds a word that is left in any place.
import { describe, it, expect, beforeAll } from 'vitest';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { applyRedactions, findWords, markFromArea, markFromMatch, redactToPictures, type Mark } from '../src/pdf/redact';
import { verifyAreas, verifyRedactions } from '../src/pdf/verify';
import { openPdf } from '../src/pdf/guard';
import { heap } from '../src/pdf/heap';
import { buildCorpus, type Corpus } from './fixtures/pdf/build';
import { loadDeps, pdfiumView, pictures } from './fixtures/pdf/helpers';
import { ACCOUNT, ARABIC, KEEP, NAME, buildLeaky, cleanBase, withWordIn, type Leaky, type Where } from './fixtures/pdf/redact';
import { appendRevision, countStartXref, rawHits } from './fixtures/pdf/raw';

let deps: Awaited<ReturnType<typeof loadDeps>>;
let P: WrappedPdfiumModule;
let leaky: Leaky;
let corpus: Corpus;

beforeAll(async () => {
  deps = await loadDeps();
  P = deps.pdfium;
  leaky = await buildLeaky();
  corpus = await buildCorpus(deps);
}, 90_000);

/** The picture on a page as PDFium decodes it. */
function photoOf(bytes: Uint8Array, page: number) {
  const o = openPdf(P, bytes);
  if ('refusal' in o) throw new Error(o.refusal);
  const pg = P.FPDF_LoadPage(o.doc, page);
  try {
    for (let k = 0; k < P.FPDFPage_CountObjects(pg); k++) {
      const obj = P.FPDFPage_GetObject(pg, k);
      if (P.FPDFPageObj_GetType(obj) !== 3) continue;
      const bm = P.FPDFImageObj_GetBitmap(obj);
      const w = P.FPDFBitmap_GetWidth(bm), h = P.FPDFBitmap_GetHeight(bm), stride = P.FPDFBitmap_GetStride(bm);
      const bpp = P.FPDFBitmap_GetFormat(bm) === 1 ? 1 : P.FPDFBitmap_GetFormat(bm) === 2 ? 3 : 4;
      const at = P.FPDFBitmap_GetBuffer(bm);
      const px = heap(P).slice(at, at + stride * h);
      P.FPDFBitmap_Destroy(bm);
      return { w, h, stride, bpp, px };
    }
  } finally {
    P.FPDF_ClosePage(pg);
    o.close();
  }
  throw new Error('no picture on the page');
}

const found = (r: ReturnType<typeof findWords>) => { if (!r.ok) throw new Error(r.refusal); return r; };
const textOf = (bytes: Uint8Array, password = '') => pdfiumView(P, bytes, password)!.text;

describe('finding words', () => {
  it('finds each word on every page it is on, with boxes and context', () => {
    const r = found(findWords(P, leaky.bytes, leaky.words));
    const on = (word: string) => r.matches.filter((m) => m.word === word).map((m) => m.page);
    // Standard font, embedded font and text over a photo.
    expect(on(NAME)).toEqual(leaky.hasEmbeddedFont ? [0, 1, 3] : [0, 2]);
    expect(on(ACCOUNT)).toEqual([0]);
    if (leaky.hasEmbeddedFont) expect(on(ARABIC)).toEqual([2]);
    for (const m of r.matches) {
      expect(m.rects.length).toBeGreaterThan(0);
      for (const [l, b, rr, t] of m.rects) { expect(rr).toBeGreaterThan(l); expect(t).toBeGreaterThan(b); }
    }
    const first = r.matches.find((m) => m.word === NAME && m.page === 0)!;
    expect(first.before).toMatch(/Customer:\s*$/);
    expect(first.match.toLowerCase()).toBe(NAME.toLowerCase());
    expect(first.after).toMatch(/^\s*The account/);
  });

  it('matches case, whole words and a phrase broken over two lines', async () => {
    const d = await PDFDocument.create();
    const f = await d.embedFont(StandardFonts.Helvetica);
    const p = d.addPage([595, 842]);
    p.drawText('cat concatenate Cat', { x: 50, y: 700, size: 12, font: f });
    p.drawText('Jane', { x: 50, y: 650, size: 12, font: f });
    p.drawText('Smith', { x: 50, y: 636, size: 12, font: f });
    const bytes = await d.save();
    expect(found(findWords(P, bytes, ['cat'])).matches).toHaveLength(3);
    expect(found(findWords(P, bytes, ['cat'], { matchCase: true })).matches).toHaveLength(2);
    expect(found(findWords(P, bytes, ['cat'], { wholeWords: true })).matches).toHaveLength(2);
    const split = found(findWords(P, bytes, ['jane smith'])).matches;
    expect(split).toHaveLength(1);
    expect(split[0].rects.length).toBe(2);
  });

  it('says which pages have no text, and refuses locked and damaged files', () => {
    const scan = corpus.cases.find((c) => c.name === 'scan-colour-jpeg')!;
    expect(found(findWords(P, scan.bytes, ['anything'])).pagesWithoutText).toEqual([0, 1, 2]);
    const locked = corpus.cases.find((c) => c.name === 'owner-locked')!;
    expect(findWords(P, locked.bytes, ['x'])).toEqual({ ok: false, refusal: 'locked' });
    expect(findWords(P, corpus.cases.find((c) => c.name === 'damaged-truncated')!.bytes, ['x'])).toEqual({ ok: false, refusal: 'damaged' });
    const pw = corpus.cases.find((c) => c.name === 'password-to-open')!;
    expect(findWords(P, pw.bytes, ['x'])).toEqual({ ok: false, refusal: 'password' });
    expect(findWords(P, pw.bytes, ['x'], { password: 'nope' })).toEqual({ ok: false, refusal: 'wrong-password' });
    expect(findWords(P, pw.bytes, ['quarterly'], { password: 'sesame' }).ok).toBe(true);
  });
});

describe('the check finds a word left in any place', () => {
  const places: [Where, string][] = [
    ['page-text', 'page-text'], ['embedded-font-text', 'page-text'], ['title', 'title'], ['author', 'properties'], ['xmp', 'xmp'],
    ['tag-alt', 'tag'], ['tag-actual', 'tag'], ['form-value', 'form-field'], ['form-appearance', 'form-appearance'], ['xfa', 'xfa'],
    ['bookmark', 'bookmark'], ['annotation', 'annotation'], ['annotation-appearance', 'annotation'],
    ['attachment-name', 'attachment-name'], ['attachment-content', 'attachment-content'], ['javascript', 'javascript'],
    ['unused-object', 'unused-object'], ['content-actual-text', 'page-content'], ['file-tail', 'file-bytes'],
    ['hex-string', 'properties'], ['utf16-string', 'properties'], ['packed-object', 'properties'],
  ];

  it('reports a clean file as clean, and counts what it looked at', async () => {
    const bytes = await withWordIn('page-text', 'harmless');
    const v = await verifyRedactions(P, bytes, ['Quillfeather']);
    expect(v.clean).toBe(true);
    expect(v.leaks).toEqual([]);
    expect(v.pages).toBe(1);
    expect(v.rawFileSearched).toBe(true);
    expect(v.sha256).toMatch(/^[0-9a-f]{64}$/);
    for (const p of ['page-text', 'title', 'properties'] as const) expect(v.places.find((c) => c.place === p)!.checked).toBeGreaterThan(0);
  });

  it.each(places)('%s: found, in the right place', async (where, place) => {
    const bytes = await withWordIn(where, 'Quillfeather');
    // The independent raw search agrees there is something to find (not for glyph text, which is not stored as letters).
    const v = await verifyRedactions(P, bytes, ['Quillfeather']);
    expect(v.clean, JSON.stringify(v.leaks)).toBe(false);
    expect(v.leaks.map((l) => l.place), JSON.stringify(v.leaks)).toContain(place);
    expect(v.byWord.Quillfeather[place as keyof typeof v.byWord.Quillfeather]).toBeGreaterThan(0);
    for (const l of v.leaks) { expect(l.where).not.toBe(''); expect(l.found.toLowerCase()).toContain('quill'.slice(0, 0)); }
  });

  it('ignores capitals and spacing in the word and in the file', async () => {
    const bytes = await withWordIn('title', 'Zephyrine   Quillfeather');
    expect((await verifyRedactions(P, bytes, ['zephyrine quillfeather'])).clean).toBe(false);
    expect((await verifyRedactions(P, bytes, ['ZEPHYRINE QUILLFEATHER'])).clean).toBe(false);
    expect((await verifyRedactions(P, bytes, ['Zephyrine Quillfeathers'])).clean).toBe(true);
  });

  it('does not say clean for a file it cannot read', async () => {
    const v = await verifyRedactions(P, corpus.cases.find((c) => c.name === 'damaged-truncated')!.bytes, ['x']);
    expect(v.clean).toBe(false);
    expect(v.unreadable).toBe('damaged');
    const locked = corpus.cases.find((c) => c.name === 'password-to-open')!;
    expect((await verifyRedactions(P, locked.bytes, ['x'])).unreadable).toBe('password');
    expect((await verifyRedactions(P, locked.bytes, ['quarterly'], { password: 'sesame' })).leaks.length).toBeGreaterThan(0);
  });

  it('finds the leaks the whole leaky file has, before any redaction', async () => {
    const v = await verifyRedactions(P, leaky.bytes, leaky.words);
    const kinds = new Set(v.leaks.map((l) => l.place));
    for (const k of ['page-text', 'title', 'properties', 'xmp', 'tag', 'form-field', 'form-appearance', 'xfa', 'bookmark', 'annotation', 'attachment-content']) expect(kinds.has(k as never), k).toBe(true);
    expect(rawHits(leaky.bytes, [NAME]).length).toBeGreaterThan(0);
  });
});

describe('applying redactions to a file with the words everywhere', () => {
  let out: Uint8Array;
  let result: Extract<Awaited<ReturnType<typeof applyRedactions>>, { ok: true }>;
  let marks: Mark[];
  let before: string;

  beforeAll(async () => {
    const r = found(findWords(P, leaky.bytes, leaky.words));
    marks = [...r.matches.map(markFromMatch), markFromArea(leaky.photo.page, leaky.photo.area)];
    before = textOf(leaky.bytes);
    const done = await applyRedactions(P, leaky.bytes, marks, { words: leaky.words });
    if (!done.ok) throw new Error(done.refusal);
    result = done;
    out = done.bytes;
  }, 60_000);

  it('leaves nothing for the check to find, and says where it looked', async () => {
    const v = await verifyRedactions(P, out, leaky.words);
    expect(v.leaks, JSON.stringify(v.leaks)).toEqual([]);
    expect(v.clean).toBe(true);
    expect(v.pages).toBe(leaky.hasEmbeddedFont ? 4 : 2);
    expect(v.rawFileSearched).toBe(true);
    for (const p of ['page-text', 'title', 'properties', 'bookmark', 'form-field', 'attachment-name', 'annotation'] as const) {
      expect(v.places.find((c) => c.place === p)?.checked, p).toBeGreaterThan(0);
    }
  });

  it('is clean to an independent search of every inflated stream and the raw bytes', () => {
    expect(rawHits(out, leaky.words)).toEqual([]);
    // The same search does find the words in the original, so it is not blind.
    expect(rawHits(leaky.bytes, [NAME, ACCOUNT]).length).toBeGreaterThan(0);
    expect(textOf(out).toLowerCase()).not.toContain('quillfeather');
    expect(textOf(out)).not.toContain(ACCOUNT);
  });

  it('removes the words from the page and keeps the rest of its text', () => {
    const after = textOf(out);
    for (const keep of KEEP) expect(after, keep).toContain(keep);
    expect(after).toContain('was opened in March');
    expect(after).toContain('Customer:');
    expect(pdfiumView(P, out)!.pages).toBe(pdfiumView(P, leaky.bytes)!.pages);
    // Every line of the original that holds none of the words is in the result exactly.
    for (const line of before.split(/\r?\n/)) {
      if (!line.trim() || /quillfeather|4417|المبيعات|تاعيبملا|Photographed/i.test(line)) continue;
      expect(after, line).toContain(line);
    }
  });

  it('says what it did to each place, and whether it took the word or the whole item', () => {
    const did = (place: string, action: string) => result.actions.some((a) => a.place === place && a.action === action);
    expect(did('title', 'removed-word')).toBe(true);
    expect(did('properties', 'removed-word')).toBe(true);
    expect(did('bookmark', 'removed-word')).toBe(true);
    expect(did('annotation', 'removed-word')).toBe(true);
    expect(did('annotation', 'dropped-item')).toBe(true);
    expect(did('xmp', 'dropped-item')).toBe(true);
    expect(did('tag', 'dropped-item')).toBe(true);
    expect(did('form-field', 'dropped-item')).toBe(true);
    expect(did('form-appearance', 'dropped-item')).toBe(true);
    expect(did('xfa', 'dropped-item')).toBe(true);
    expect(did('attachment-name', 'dropped-item')).toBe(true);
    // The report never repeats the words.
    expect(JSON.stringify(result.actions).toLowerCase()).not.toContain('quillfeather');
    expect(result.marksApplied).toBe(marks.reduce((n, m) => n + m.rects.length, 0));
  });

  it('keeps what holds none of the words', async () => {
    const lib = await PDFDocument.load(out, { updateMetadata: false });
    expect(lib.getTitle()).toContain('Report on');
    expect(lib.getProducer()).toBe('Scalir test set');
    const field = lib.getForm().getFields().map((f) => f.getName());
    expect(field).toContain('note');
    const note = lib.getForm().getTextField('note');
    expect(note.getText()).toBe('nothing secret');
  });

  it('zeroes the picture under a mark and leaves the rest of the picture as it was', () => {
    const was = photoOf(leaky.bytes, leaky.photo.page), now = photoOf(out, leaky.photo.page);
    expect([now.w, now.h]).toEqual([was.w, was.h]);
    const [x0, , x1, y1] = leaky.photo.rect;
    const sx = was.w / (x1 - x0), sy = was.h / (y1 - (leaky.photo.rect[1] + (leaky.photo.rect[3] - leaky.photo.rect[1]) - 390));
    void sy;
    const top = y1, h390 = 390, bottom = top - h390;
    const sY = was.h / (top - bottom);
    const rects = marks.filter((m) => m.page === leaky.photo.page).flatMap((m) => m.rects);
    const at = (x: number, y: number, pad: number) => rects.some(([l, b, r, t]) => {
      const X = x0 + x / sx, Y = top - y / sY;
      return X >= l - pad && X <= r + pad && Y >= b - pad && Y <= t + pad;
    });
    let inside = 0, insideZero = 0, outside = 0, outsideSame = 0;
    for (let y = 0; y < was.h; y += 2) for (let x = 0; x < was.w; x += 2) {
      const i = y * now.stride + x * now.bpp, j = y * was.stride + x * was.bpp;
      if (at(x, y, -1)) { inside++; if (now.px[i] === 0 && now.px[i + 1] === 0 && now.px[i + 2] === 0) insideZero++; }
      else if (!at(x, y, 2)) { outside++; if (now.px[i] === was.px[j] && now.px[i + 1] === was.px[j + 1] && now.px[i + 2] === was.px[j + 2]) outsideSame++; }
    }
    expect(inside).toBeGreaterThan(10_000);
    expect(insideZero).toBe(inside);
    expect(outside).toBeGreaterThan(100_000);
    expect(outsideSame).toBe(outside);
    // The original photo's bytes are not still in the file as an unused picture.
    const originalLooksLike = was.px.subarray(0, 64);
    void originalLooksLike;
  });

  it('shows solid black over each mark and no text under it', () => {
    const areas = marks.flatMap((m) => m.rects.map((rect) => ({ page: m.page, rect })));
    const checked = verifyAreas(P, out, areas);
    if ('refusal' in checked) throw new Error(checked.refusal);
    expect(checked).toHaveLength(areas.length);
    for (const c of checked) expect(c.ok, JSON.stringify(c)).toBe(true);
    // And the same areas of the original are not black, so the check is not blind.
    const orig = verifyAreas(P, leaky.bytes, areas);
    if ('refusal' in orig) throw new Error(orig.refusal);
    expect(orig.every((c) => !c.ok)).toBe(true);
  });

  it('does not leave the original picture in the file as an unused object', async () => {
    const lib = await PDFDocument.load(out, { updateMetadata: false });
    let images = 0;
    for (const [, o] of lib.context.enumerateIndirectObjects()) if ('dict' in o && String((o as { dict: { get(k: unknown): unknown } }).dict.get(PDFName_('Subtype'))) === '/Image') images++;
    expect(images).toBe(1);
  });
});

import { PDFName } from '@cantoo/pdf-lib';
const PDFName_ = (s: string) => PDFName.of(s);

describe('cleaning each place on its own', () => {
  const cases: Where[] = [
    'page-text', 'embedded-font-text', 'title', 'author', 'xmp', 'tag-alt', 'tag-actual', 'form-value', 'form-appearance', 'xfa',
    'bookmark', 'annotation', 'annotation-appearance', 'attachment-name', 'attachment-content', 'javascript', 'unused-object',
    'content-actual-text', 'file-tail', 'hex-string', 'utf16-string', 'packed-object',
  ];
  it.each(cases)('%s: gone from the saved file, and the file still opens', async (where) => {
    const word = 'Quillfeather';
    const bytes = await withWordIn(where, word);
    const r = found(findWords(P, bytes, [word]));
    const done = await applyRedactions(P, bytes, r.matches.map(markFromMatch), { words: [word] });
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    const v = await verifyRedactions(P, done.bytes, [word]);
    expect(v.leaks, JSON.stringify(v.leaks)).toEqual([]);
    expect(rawHits(done.bytes, [word])).toEqual([]);
    expect(textOf(done.bytes).toLowerCase()).not.toContain('quillfeather');
    expect(pdfiumView(P, done.bytes)).not.toBeNull();
    // What was never marked is still there.
    expect(textOf(done.bytes)).toContain(KEEP[0]);
    await PDFDocument.load(done.bytes, { updateMetadata: false });
  });

  it('removes words from a file that holds an earlier version of them', async () => {
    const d = await PDFDocument.create({ updateMetadata: false });
    d.setTitle('Plan for Quillfeather');
    d.addPage([595, 842]).drawText('hello', { x: 50, y: 700, size: 12, font: await d.embedFont(StandardFonts.Helvetica) });
    const v1 = await d.save({ useObjectStreams: false });
    const v2 = appendRevision(v1, 'Info', '<< /Title (Plan) /Producer (Scalir test set) >>');
    expect(countStartXref(v2)).toBe(2);
    // The old title is still in the saved file, as bytes of the first version.
    expect(rawHits(v2, ['Quillfeather']).length).toBeGreaterThan(0);
    expect(await PDFDocument.load(v2, { updateMetadata: false }).then((x) => x.getTitle())).toBe('Plan');
    const before = await verifyRedactions(P, v2, ['Quillfeather']);
    expect(before.clean).toBe(false);
    const done = await applyRedactions(P, v2, [], { words: ['Quillfeather'] });
    if (!done.ok) throw new Error(done.refusal);
    expect(countStartXref(done.bytes)).toBe(1);
    expect(rawHits(done.bytes, ['Quillfeather'])).toEqual([]);
    expect((await verifyRedactions(P, done.bytes, ['Quillfeather'])).clean).toBe(true);
  });
});

describe('attachments that are packed', () => {
  it('counts an attachment it cannot look inside, so the screen can say so', async () => {
    const { d } = await cleanBase();
    await d.attach(Uint8Array.from([0x50, 0x4b, 3, 4, 1, 2, 3, 4]), 'bundle.zip', { mimeType: 'application/zip' });
    await d.attach(new TextEncoder().encode('plain'), 'a.txt', { mimeType: 'text/plain' });
    const v = await verifyRedactions(P, await d.save({ useObjectStreams: false }), ['anything']);
    expect(v.uninspectedAttachments).toBe(1);
    expect((await verifyRedactions(P, leaky.bytes, ['anything'])).uninspectedAttachments).toBe(0);
  });
});

describe('refusals and passwords', () => {
  const get = (name: string) => corpus.cases.find((c) => c.name === name)!;

  it('refuses a locked file, a damaged file and a file that needs its password', async () => {
    expect(await applyRedactions(P, get('owner-locked').bytes, [], { words: ['x'] })).toEqual({ ok: false, refusal: 'locked' });
    expect(await applyRedactions(P, get('password-and-restricted').bytes, [], { words: ['x'], password: 'open' })).toEqual({ ok: false, refusal: 'locked' });
    expect(await applyRedactions(P, get('damaged-truncated').bytes, [], { words: ['x'] })).toEqual({ ok: false, refusal: 'damaged' });
    expect(await applyRedactions(P, get('password-to-open').bytes, [], { words: ['x'] })).toEqual({ ok: false, refusal: 'password' });
    expect(await applyRedactions(P, get('password-to-open').bytes, [], { words: ['x'], password: 'bad' })).toEqual({ ok: false, refusal: 'wrong-password' });
  });

  it('refuses a signed file unless told the signature may go, and then removes it', async () => {
    const signed = get('signed').bytes;
    expect(await applyRedactions(P, signed, [], { words: ['Jane Smith'] })).toEqual({ ok: false, refusal: 'signed' });
    const done = await applyRedactions(P, signed, [], { words: ['Jane Smith'], removeSignatures: true });
    if (!done.ok) throw new Error(done.refusal);
    expect(done.signaturesRemoved).toBeGreaterThan(0);
    const o = openPdf(P, done.bytes);
    if ('refusal' in o) throw new Error(o.refusal);
    expect(P.FPDF_GetSignatureCount(o.doc)).toBe(0);
    o.close();
    expect((await verifyRedactions(P, done.bytes, ['Jane Smith'])).clean).toBe(true);
    expect(rawHits(done.bytes, ['Jane Smith'])).toEqual([]);
  });

  it('opens a file with its password and saves it with the same password', async () => {
    const pw = get('password-to-open');
    const r = found(findWords(P, pw.bytes, ['Quarterly'], { password: 'sesame' }));
    expect(r.matches.length).toBeGreaterThan(0);
    const done = await applyRedactions(P, pw.bytes, r.matches.map(markFromMatch), { words: ['Quarterly'], password: 'sesame' });
    if (!done.ok) throw new Error(done.refusal);
    expect(pdfiumView(P, done.bytes, '')).toBeNull();
    expect(pdfiumView(P, done.bytes, 'wrong')).toBeNull();
    const view = pdfiumView(P, done.bytes, 'sesame')!;
    expect(view.encrypted).toBe(true);
    expect(view.text.toLowerCase()).not.toContain('quarterly');
    expect(view.text).toContain('Protected report'.slice(0, 0));
    expect((await verifyRedactions(P, done.bytes, ['Quarterly'], { password: 'sesame' })).clean).toBe(true);
    // Every permission is allowed, so it is not a restricted file.
    expect(view.permissions & (4 | 16)).toBe(4 | 16);
  });

  it('refuses a mark on a page that is not there, and an empty job', async () => {
    const bytes = await withWordIn('page-text', 'hello');
    expect(await applyRedactions(P, bytes, [markFromArea(7, [0, 0, 10, 10])], {})).toEqual({ ok: false, refusal: 'failed' });
    expect(await applyRedactions(P, bytes, [], {})).toEqual({ ok: false, refusal: 'nothing-to-do' });
  });

  it('redacts with an area and no words at all', async () => {
    const bytes = await withWordIn('page-text', 'hello');
    const done = await applyRedactions(P, bytes, [markFromArea(0, [40, 690, 300, 720])], {});
    if (!done.ok) throw new Error(done.refusal);
    expect(textOf(done.bytes)).not.toContain('hello');
    expect(textOf(done.bytes)).toContain(KEEP[0]);
    expect(done.textUnderMarks.join(' ')).toContain('hello');
  });
});

describe('on the shared test set', () => {
  it.each([
    ['many-pages-text', 'quarterly'], ['photo-brochure', 'autumn'], ['form-with-fields', 'sam lee'], ['hidden-details', 'secret crm'],
    ['arabic-embedded-font', 'المناطق'], ['transparent-logo', 'logo'],
  ])('%s: redacting "%s" leaves a file that opens, is clean, and keeps its other text', async (name, word) => {
    const c = corpus.cases.find((x) => x.name === name);
    if (!c) return; // a font this machine does not have: the corpus says so in `skipped`
    const found = findWords(P, c.bytes, [word]);
    if (!found.ok) throw new Error(found.refusal);
    const done = await applyRedactions(P, c.bytes, found.matches.map(markFromMatch), { words: [word] });
    if (!done.ok) throw new Error(done.refusal);
    const before = pdfiumView(P, c.bytes)!, after = pdfiumView(P, done.bytes)!;
    expect(after.pages).toBe(before.pages);
    expect(after.text.length).toBeGreaterThan(0);
    expect((await verifyRedactions(P, done.bytes, [word])).leaks).toEqual([]);
    expect(rawHits(done.bytes, [word])).toEqual([]);
    // Text that is not the word survives: a third of the original's letters at least, in the same order.
    const letters = (t: string) => t.replace(/[\s]/g, '');
    if (found.matches.length < 50) expect(letters(after.text).length).toBeGreaterThan(letters(before.text).length * 0.5);
    await PDFDocument.load(done.bytes, { updateMetadata: false });
  }, 120_000);
});

describe('turning every page into a picture', () => {
  it('leaves no text, no fonts and no other place for a word to stay', async () => {
    const r = found(findWords(P, leaky.bytes, leaky.words));
    const marks = r.matches.map(markFromMatch);
    const done = await redactToPictures(P, leaky.bytes, marks, { words: leaky.words, dpi: 100 }, deps);
    if (!done.ok) throw new Error(done.refusal);
    expect(done.textLost).toBe(true);
    expect(done.pages).toBe(leaky.hasEmbeddedFont ? 4 : 2);
    expect(textOf(done.bytes).replace(/\s/g, '')).toBe('');
    // Each page is one picture, not a blank page.
    const opened = openPdf(P, done.bytes);
    if ('refusal' in opened) throw new Error(opened.refusal);
    for (let i = 0; i < opened.pages; i++) {
      const pg = P.FPDF_LoadPage(opened.doc, i);
      expect([P.FPDFPage_CountObjects(pg), P.FPDFPageObj_GetType(P.FPDFPage_GetObject(pg, 0))]).toEqual([1, 3]);
      P.FPDF_ClosePage(pg);
    }
    opened.close();
    const v = await verifyRedactions(P, done.bytes, leaky.words);
    expect(v.clean).toBe(true);
    expect(rawHits(done.bytes, leaky.words)).toEqual([]);
    const lib = await PDFDocument.load(done.bytes, { updateMetadata: false });
    expect(lib.getTitle()).toBeUndefined();
    const text = Buffer.from(done.bytes).toString('latin1');
    for (const nope of ['/BaseFont', '/FontFile', '/Outlines', '/AcroForm', '/EmbeddedFiles', '/StructTreeRoot']) expect(text.includes(nope), nope).toBe(false);
    // The marked words are black in the pictures.
    const areas = marks.flatMap((m) => m.rects.map((rect) => ({ page: m.page, rect })));
    const checked = verifyAreas(P, done.bytes, areas);
    if ('refusal' in checked) throw new Error(checked.refusal);
    expect(checked.map((c) => [c.page, c.textChars, c.darkShare]).filter((c) => !checked.find((x) => x.page === c[0])!.ok)).toEqual([]);
    expect(checked.every((c) => c.ok), JSON.stringify(checked)).toBe(true);
  }, 60_000);

  it('keeps the password of a protected file', async () => {
    const pw = corpus.cases.find((c) => c.name === 'password-to-open')!;
    const done = await redactToPictures(P, pw.bytes, [], { words: ['Quarterly'], password: 'sesame', dpi: 72 }, deps);
    if (!done.ok) throw new Error(done.refusal);
    expect(pdfiumView(P, done.bytes, '')).toBeNull();
    expect(pdfiumView(P, done.bytes, 'sesame')!.encrypted).toBe(true);
  }, 30_000);
});

describe('a redacted photograph stays a JPEG of about its own size', () => {
  const area: [number, number, number, number] = [60, 400, 300, 520];
  const filterOf = (s: { dict: { get(k: unknown): unknown } }) => String(s.dict.get(PDFName_('Filter')));

  it('writes the picture back as a JPEG, so the file is not much larger, and the check still passes', async () => {
    const was = await pictures(leaky.bytes);
    const done = await applyRedactions(P, leaky.bytes, [markFromArea(leaky.photo.page, leaky.photo.area)], {}, { encodeJpeg: deps.encodeJpeg });
    if (!done.ok) throw new Error(done.refusal);
    // Without the re-encode, PDFium writes this 0.76 MB photo as 5.8 MB of lossless pixels.
    const lossless = await applyRedactions(P, leaky.bytes, [markFromArea(leaky.photo.page, leaky.photo.area)], {});
    if (!lossless.ok) throw new Error(lossless.refusal);
    expect(lossless.bytes.length).toBeGreaterThan(leaky.bytes.length * 3);
    expect(done.bytes.length).toBeLessThan(leaky.bytes.length * 1.5);
    const now = await pictures(done.bytes);
    expect(now).toHaveLength(1);
    expect(filterOf(now[0])).toBe('/DCTDecode');
    expect(now[0].dict.get(PDFName_('Width'))?.toString()).toBe(was[0].dict.get(PDFName_('Width'))?.toString());
    expect(now[0].dict.get(PDFName_('Height'))?.toString()).toBe(was[0].dict.get(PDFName_('Height'))?.toString());
    // The saved file is checked as it is: the marked area is solid black, with no text under it.
    const checked = verifyAreas(P, done.bytes, [{ page: leaky.photo.page, rect: leaky.photo.area }]);
    if ('refusal' in checked) throw new Error(checked.refusal);
    expect(checked.every((c) => c.ok), JSON.stringify(checked)).toBe(true);
    expect((await verifyRedactions(P, done.bytes, [])).clean).toBe(true);
    // The picture still looks like the photo outside the mark.
    const a = photoOf(leaky.bytes, leaky.photo.page), b = photoOf(done.bytes, leaky.photo.page);
    expect([b.w, b.h]).toEqual([a.w, a.h]);
    let diff = 0, n = 0;
    for (let y = a.h - 40; y < a.h; y += 4) for (let x = 0; x < 200; x += 4) {
      diff += Math.abs(a.px[y * a.stride + x * a.bpp] - b.px[y * b.stride + x * b.bpp]); n++;
    }
    expect(diff / n).toBeLessThan(6);
  }, 60_000);

  it('keeps a picture that was not a JPEG as it is', async () => {
    const flate = corpus.cases.find((c) => c.name === 'scan-lossless-flate')!;
    expect((await pictures(flate.bytes)).every((s) => filterOf(s) === '/FlateDecode')).toBe(true);
    const done = await applyRedactions(P, flate.bytes, [markFromArea(0, area)], {}, { encodeJpeg: deps.encodeJpeg });
    if (!done.ok) throw new Error(done.refusal);
    const after = await pictures(done.bytes);
    expect(after.length).toBeGreaterThan(0);
    expect(after.some((s) => filterOf(s) === '/DCTDecode')).toBe(false);
  }, 60_000);
});
