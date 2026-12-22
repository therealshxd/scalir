// Building new PDFs from page references: merge, reorder, rotate, delete, extract, split. Real PDFium
// and pdf-lib, over small files made here and the shared test set.
import { describe, it, expect, beforeAll } from 'vitest';
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRef, PDFString, StandardFonts } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { buildPdf, buildPdfs, type SourceFile } from '../src/pdf/organise';
import { parsePageRange, splitAfter, splitEvery } from '../src/pdf/pageRange';
import { pdfInfo } from '../src/pdf/render';
import { buildCorpus, type Corpus } from './fixtures/pdf/build';
import { loadDeps, pdfiumView } from './fixtures/pdf/helpers';

let P: WrappedPdfiumModule;
let corpus: Corpus;
const N = PDFName.of;

/** A document whose pages say "A1", "A2", and so on, each of the given size. */
async function makeDoc(label: string, sizes: [number, number][], tweak?: (d: PDFDocument) => void | Promise<void>) {
  const d = await PDFDocument.create({ updateMetadata: false });
  const font = await d.embedFont(StandardFonts.Helvetica);
  sizes.forEach((size, i) => {
    const p = d.addPage(size);
    p.drawText(`${label}${i + 1}`, { x: 40, y: size[1] - 80, size: 36, font });
  });
  await tweak?.(d);
  return new Uint8Array(await d.save());
}
const A4: [number, number] = [595, 842], LETTER: [number, number] = [612, 792], WIDE: [number, number] = [842, 595];
const src = (name: string, bytes: Uint8Array, password?: string): SourceFile => ({ name, bytes, password });
const view = (bytes: Uint8Array, password = '') => pdfiumView(P, bytes, password)!;
const labels = (bytes: Uint8Array, password = '') => view(bytes, password).text.split('\n').slice(0, -1).map((t) => t.trim());
const ok = <T extends { status: string }>(r: T) => {
  if (r.status !== 'ok') throw new Error(`expected ok, got ${JSON.stringify(r)}`);
  return r as Extract<T, { status: 'ok' }>;
};
const pageLeaves = async (bytes: Uint8Array) => {
  const d = await PDFDocument.load(bytes);
  return d.context.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFDict && o.get(N('Type')) === N('Page')).length;
};

let A: Uint8Array, B: Uint8Array, C: Uint8Array;

beforeAll(async () => {
  const deps = await loadDeps();
  P = deps.pdfium;
  corpus = await buildCorpus(deps);
  A = await makeDoc('A', [A4, A4, A4]);
  B = await makeDoc('B', [LETTER, LETTER]);
  C = await makeDoc('C', [WIDE, WIDE, WIDE, WIDE]);
}, 90_000);

describe('merging, reordering, deleting, extracting', () => {
  it('merges three files in the order asked, with every page and its text unchanged', async () => {
    const files = [src('a.pdf', A), src('b.pdf', B), src('c.pdf', C)];
    const all = (s: number, n: number) => Array.from({ length: n }, (_, i) => ({ source: s, page: i }));
    const r = ok(await buildPdf(P, files, [...all(2, 4), ...all(0, 3), ...all(1, 2)]));
    expect(r.pages).toBe(9);
    expect(labels(r.bytes)).toEqual(['C1', 'C2', 'C3', 'C4', 'A1', 'A2', 'A3', 'B1', 'B2']);
    expect(view(r.bytes).pages).toBe(9);
    // Text is copied as it is, not redrawn: the pages' content streams are the very same bytes.
    const out = await PDFDocument.load(r.bytes), orig = await PDFDocument.load(A);
    const content = (d: PDFDocument, i: number) => {
      const c = d.getPage(i).node.lookup(N('Contents'));
      return c && 'getContents' in c ? Buffer.from((c as unknown as { getContents(): Uint8Array }).getContents()).toString('latin1') : '';
    };
    expect(content(out, 4)).toBe(content(orig, 0));
  });

  it('keeps each page at its own size when files of different sizes are merged', async () => {
    const r = ok(await buildPdf(P, [src('a', A), src('b', B), src('c', C)], [
      { source: 0, page: 0 }, { source: 1, page: 0 }, { source: 2, page: 0 }, { source: 0, page: 2 },
    ]));
    const info = pdfInfo(P, r.bytes);
    if (info.status !== 'ok') throw new Error('no info');
    expect(info.sizes.map((s) => [Math.round(s.width), Math.round(s.height)])).toEqual([[595, 842], [612, 792], [842, 595], [595, 842]]);
    expect(r.kept.join(' ')).toMatch(/own size/);
  });

  it('deletes pages by leaving them out, and extracts a range typed as page numbers', async () => {
    const del = ok(await buildPdf(P, [src('c', C)], [{ source: 0, page: 0 }, { source: 0, page: 2 }, { source: 0, page: 3 }]));
    expect(labels(del.bytes)).toEqual(['C1', 'C3', 'C4']);
    const range = parsePageRange('2-3', 4);
    if (!('pages' in range)) throw new Error('range');
    const ex = ok(await buildPdf(P, [src('c', C)], range.pages.map((page) => ({ source: 0, page }))));
    expect(labels(ex.bytes)).toEqual(['C2', 'C3']);
    // Only the pages asked for come with it: not the rest of the file.
    expect(await pageLeaves(ex.bytes)).toBe(2);
  });

  it('puts a page in twice and reverses a whole file', async () => {
    const twice = ok(await buildPdf(P, [src('a', A)], [{ source: 0, page: 1 }, { source: 0, page: 1 }]));
    expect(labels(twice.bytes)).toEqual(['A2', 'A2']);
    const rev = ok(await buildPdf(P, [src('a', A)], [2, 1, 0].map((page) => ({ source: 0, page }))));
    expect(labels(rev.bytes)).toEqual(['A3', 'A2', 'A1']);
  });

  it('refuses an empty list and a page that is not in the file', async () => {
    expect(await buildPdf(P, [src('a', A)], [])).toMatchObject({ status: 'error', error: 'empty' });
    expect(await buildPdf(P, [src('a', A)], [{ source: 0, page: 3 }])).toMatchObject({ status: 'error', error: 'bad-reference', source: 0 });
    expect(await buildPdf(P, [src('a', A)], [{ source: 4, page: 0 }])).toMatchObject({ status: 'error', error: 'bad-reference' });
    expect(await buildPdf(P, [src('a', A)], [{ source: 0, page: 0 }], { maxTotalBytes: 10 })).toMatchObject({ status: 'error', error: 'too-big' });
  });
});

describe('turning pages', () => {
  it('turns by 90 degrees on top of the turn a page already has, and draws it that way', async () => {
    const turned = await makeDoc('T', [A4, A4], (d) => { d.getPage(1).setRotation({ type: 'degrees', angle: 90 } as never); });
    const r = ok(await buildPdf(P, [src('t', turned)], [
      { source: 0, page: 0, rotate: 90 }, { source: 0, page: 0, rotate: 270 }, { source: 0, page: 1 }, { source: 0, page: 1, rotate: 90 },
      { source: 0, page: 0, rotate: -90 }, { source: 0, page: 0, rotate: 360 },
    ]));
    const out = await PDFDocument.load(r.bytes);
    expect(out.getPages().map((p) => p.getRotation().angle)).toEqual([90, 270, 90, 180, 270, 0]);
    const info = pdfInfo(P, r.bytes);
    if (info.status !== 'ok') throw new Error('no info');
    // The page is shown on its side: width and height swap.
    expect(info.sizes[0]).toMatchObject({ width: 842, height: 595, rotation: 90 });
    expect(info.sizes[5]).toMatchObject({ width: 595, height: 842, rotation: 0 });
    expect(labels(r.bytes)[0]).toBe('T1');
  });

  it('turns a page that gets its turn from the page tree, not from the page itself', async () => {
    const d = await PDFDocument.create({ updateMetadata: false });
    d.addPage(A4).drawText('I1', { x: 40, y: 700, size: 30 });
    d.catalog.lookup(N('Pages'), PDFDict).set(N('Rotate'), PDFNumber.of(90));
    const bytes = new Uint8Array(await d.save());
    const r = ok(await buildPdf(P, [src('i', bytes)], [{ source: 0, page: 0, rotate: 90 }]));
    expect((await PDFDocument.load(r.bytes)).getPage(0).getRotation().angle).toBe(180);
  });
});

describe('splitting', () => {
  it('builds one file per part', async () => {
    const parts = splitEvery(4, 3);
    expect(parts).toEqual([[0, 1, 2], [3]]);
    expect(splitAfter(10, [3, 7])).toEqual([[0, 1, 2], [3, 4, 5, 6], [7, 8, 9]]);
    const seen: string[] = [];
    const done = await buildPdfs(P, [src('c.pdf', C)], parts.map((p, i) => ({ name: `c-part-${i + 1}.pdf`, refs: p.map((page) => ({ source: 0, page })) })), {},
      (name) => { seen.push(name); });
    expect(seen).toEqual(['c-part-1.pdf', 'c-part-2.pdf']);
    expect(done.map((d) => labels(ok(d.result).bytes))).toEqual([['C1', 'C2', 'C3'], ['C4']]);
  });

  it('reads page ranges and says what is wrong with a bad one', () => {
    expect(parsePageRange('1-3, 5, 8-', 10)).toEqual({ pages: [0, 1, 2, 4, 7, 8, 9] });
    expect(parsePageRange('-2', 10)).toEqual({ pages: [0, 1] });
    expect(parsePageRange('3-1', 5)).toEqual({ pages: [2, 1, 0] });
    expect(parsePageRange('1-99', 10)).toEqual({ error: 'This document has 10 pages.' });
    expect(parsePageRange('abc', 10)).toMatchObject({ error: expect.stringContaining('"abc"') });
    expect(parsePageRange('', 10)).toMatchObject({ error: expect.any(String) });
    expect(parsePageRange('0', 10)).toMatchObject({ error: expect.any(String) });
  });
});

/** A four-page file with links, a comment and bookmarks. */
async function linked(label = 'L') {
  return makeDoc(label, [A4, A4, A4, A4], (d) => {
    const ctx = d.context, pages = d.getPages();
    const link = (rect: number[], extra: object) => ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: rect, Border: [0, 0, 0], ...extra }));
    pages[0].node.set(N('Annots'), ctx.obj([
      link([10, 10, 100, 40], { Dest: [pages[2].ref, 'Fit'] }),
      link([10, 50, 100, 80], { Dest: [pages[1].ref, 'Fit'] }),
      link([10, 90, 100, 120], { A: { S: 'GoTo', D: [pages[3].ref, 'XYZ', 0, 800, null] } }),
      link([10, 130, 100, 160], { A: { S: 'URI', URI: PDFString.of('https://example.com') } }),
      ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Text', Rect: [200, 200, 220, 220], Contents: PDFString.of('a note') })),
    ]));
    const root = ctx.nextRef(), refs = [0, 1, 2, 3].map(() => ctx.nextRef());
    refs.forEach((r, i) => ctx.assign(r, ctx.obj({
      Title: PDFHexString.fromText(`Chapter ${i + 1}`), Parent: root, Dest: [pages[i].ref, 'Fit'],
      ...(i > 0 ? { Prev: refs[i - 1] } : {}), ...(i < 3 ? { Next: refs[i + 1] } : {}),
    })));
    ctx.assign(root, ctx.obj({ Type: 'Outlines', First: refs[0], Last: refs[3], Count: 4 }));
    d.catalog.set(N('Outlines'), root);
  });
}

describe('links, comments and bookmarks', () => {
  const annotsOf = async (bytes: Uint8Array, page: number) => {
    const d = await PDFDocument.load(bytes);
    const a = d.getPage(page).node.lookupMaybe(N('Annots'), PDFArray);
    return { d, list: (a?.asArray() ?? []).map((e) => d.context.lookup(e, PDFDict)) };
  };
  const outlineTitles = async (bytes: Uint8Array) => {
    const d = await PDFDocument.load(bytes), out: { title: string; page: number }[] = [];
    const pages = d.getPages().map((p) => p.ref.tag);
    const root = d.catalog.lookupMaybe(N('Outlines'), PDFDict);
    let cur = root?.get(N('First'));
    while (cur) {
      const it = d.context.lookup(cur, PDFDict);
      const dest = it.lookup(N('Dest'), PDFArray);
      out.push({ title: (it.lookup(N('Title')) as PDFHexString).decodeText(), page: pages.indexOf((dest.get(0) as PDFRef).tag) });
      cur = it.get(N('Next'));
    }
    return out;
  };

  it('keeps links between pages that stay, pointing at their new places, and drops those that cannot work', async () => {
    const bytes = await linked();
    // Pages 1 and 3 and 4 stay, in a new order: 4, 1, 3.
    const r = ok(await buildPdf(P, [src('l.pdf', bytes)], [3, 0, 2].map((page) => ({ source: 0, page }))));
    const { d, list } = await annotsOf(r.bytes, 1);
    const dests = list.filter((a) => a.get(N('Subtype')) === N('Link')).map((a) => {
      const arr = a.lookupMaybe(N('Dest'), PDFArray) ?? a.lookupMaybe(N('A'), PDFDict)?.lookupMaybe(N('D'), PDFArray);
      return arr ? d.getPages().findIndex((p) => p.ref === arr.get(0)) : -1;
    });
    // Page 1's link to page 3 now goes to position 2 and its link to page 4 to position 0.
    expect(dests.filter((i) => i >= 0).sort()).toEqual([0, 2]);
    expect(list.some((a) => a.get(N('A')) && (a.lookup(N('A'), PDFDict).get(N('S')) as PDFName).decodeText() === 'URI')).toBe(true);
    expect(list.some((a) => a.get(N('Subtype')) === N('Text'))).toBe(true);
    // No page the links pointed at, and which went, was dragged in.
    expect(await pageLeaves(r.bytes)).toBe(3);
    expect(view(r.bytes).pages).toBe(3);
    expect(r.lost.join(' ')).toMatch(/1 link to pages that are not in the new file was removed/);
    expect(r.kept.join(' ')).toMatch(/3 links kept/);
    expect(r.kept.join(' ')).toMatch(/1 comment or markup kept/);
  });

  it('keeps the bookmarks of pages that stay and says how many it removed', async () => {
    const bytes = await linked();
    const r = ok(await buildPdf(P, [src('l.pdf', bytes)], [2, 0].map((page) => ({ source: 0, page }))));
    expect(await outlineTitles(r.bytes)).toEqual([{ title: 'Chapter 1', page: 1 }, { title: 'Chapter 3', page: 0 }]); // in the file's own order
    expect(r.kept.join(' ')).toMatch(/2 bookmarks kept/);
    expect(r.lost.join(' ')).toMatch(/2 bookmarks for pages that are not in the new file were removed/);
    // PDFium reads the new bookmarks too.
    const M = P.pdfium;
    const buf = M.wasmExports.malloc(r.bytes.length);
    (M as unknown as { HEAPU8: Uint8Array }).HEAPU8.set(r.bytes, buf);
    const doc = P.FPDF_LoadMemDocument(buf, r.bytes.length, '');
    const first = P.FPDFBookmark_GetFirstChild(doc, 0);
    expect(first).toBeTruthy();
    expect(P.FPDFDest_GetDestPageIndex(doc, P.FPDFBookmark_GetDest(doc, first))).toBe(1);
    P.FPDF_CloseDocument(doc);
    M.wasmExports.free(buf);
  });

  it('puts bookmarks of several files under the files\' names, and says nothing was lost when all stay', async () => {
    const one = await linked('L'), two = await linked('M');
    const all = (s: number) => [0, 1, 2, 3].map((page) => ({ source: s, page }));
    const r = ok(await buildPdf(P, [src('first.pdf', one), src('second.pdf', two)], [...all(0), ...all(1)]));
    const d = await PDFDocument.load(r.bytes);
    const top = d.catalog.lookup(N('Outlines'), PDFDict);
    expect((top.lookup(N('Count')) as PDFNumber).asNumber()).toBe(10); // 2 headings and 8 chapters
    const head = d.context.lookup(top.get(N('First')), PDFDict);
    expect((head.lookup(N('Title')) as PDFHexString).decodeText()).toBe('first');
    expect(r.lost.join(' ')).not.toMatch(/bookmark|link/);
    expect(await pageLeaves(r.bytes)).toBe(8);
  });

  it('does not repeat a page\'s links as a second copy of its destination', async () => {
    const bytes = await linked();
    const r = ok(await buildPdf(P, [src('l.pdf', bytes)], [0, 0, 2].map((page) => ({ source: 0, page }))));
    expect(await pageLeaves(r.bytes)).toBe(3);
    expect(labels(r.bytes)).toEqual(['L1', 'L1', 'L3']);
  });

  it('is much smaller when one page is taken out of a large file', async () => {
    const big = corpus.cases.find((c) => c.name === 'many-pages-text')!;
    const r = ok(await buildPdf(P, [src('big.pdf', big.bytes)], [{ source: 0, page: 100 }]));
    expect(r.bytes.length).toBeLessThan(big.bytes.length / 20);
    expect(view(r.bytes).pages).toBe(1);
    expect(view(r.bytes).text).toContain('Section 101');
  });
});

describe('form fields', () => {
  it('keeps the fields of the pages that stay, filled in and still fillable', async () => {
    const form = corpus.cases.find((c) => c.name === 'form-with-fields')!;
    const r = ok(await buildPdf(P, [src('form.pdf', form.bytes), src('a.pdf', A)], [{ source: 1, page: 0 }, { source: 0, page: 0 }]));
    const d = await PDFDocument.load(r.bytes);
    const fields = d.getForm().getFields();
    expect(fields.map((f) => f.getName()).sort()).toEqual(['agree', 'name']);
    expect(d.getForm().getTextField('name').getText()).toBe('Sam Lee');
    expect(d.getForm().getCheckBox('agree').isChecked()).toBe(true);
    expect(r.kept.join(' ')).toMatch(/2 form fields kept/);
    expect(await pageLeaves(r.bytes)).toBe(2);
  });

  it('does not drag in the other pages when one field has a widget on each of two pages', async () => {
    const bytes = await makeDoc('F', [A4, A4, A4], (d) => {
      const f = d.getForm().createTextField('shared');
      f.setText('both');
      f.addToPage(d.getPage(0), { x: 40, y: 400, width: 150, height: 20 });
      f.addToPage(d.getPage(2), { x: 40, y: 400, width: 150, height: 20 });
    });
    const r = ok(await buildPdf(P, [src('f.pdf', bytes)], [{ source: 0, page: 0 }]));
    expect(await pageLeaves(r.bytes)).toBe(1);
    const d = await PDFDocument.load(r.bytes);
    expect(d.getForm().getTextField('shared').acroField.getWidgets()).toHaveLength(1);
    const both = ok(await buildPdf(P, [src('f.pdf', bytes)], [{ source: 0, page: 0 }, { source: 0, page: 2 }]));
    expect((await PDFDocument.load(both.bytes)).getForm().getTextField('shared').acroField.getWidgets()).toHaveLength(2);
  });

  it('says so when fields of the same name from two files will share a value, and when a repeated page loses its fields', async () => {
    const form = corpus.cases.find((c) => c.name === 'form-with-fields')!;
    const r = ok(await buildPdf(P, [src('one.pdf', form.bytes), src('two.pdf', form.bytes)], [{ source: 0, page: 0 }, { source: 1, page: 0 }, { source: 1, page: 0 }]));
    expect(r.lost.join(' ')).toMatch(/same name in different files will share one value/);
    expect(r.lost.join(' ')).toMatch(/not repeated on a page that is used more than once/);
  });
});

describe('what cannot be carried over is said', () => {
  it('names a feature the file had and the new one does not', async () => {
    const tagged = await makeDoc('G', [A4], (d) => {
      d.catalog.set(N('StructTreeRoot'), d.context.obj({ Type: 'StructTreeRoot' }));
      d.catalog.set(N('PageLabels'), d.context.obj({ Nums: [0, { S: 'r' }] }));
    });
    const r = ok(await buildPdf(P, [src('g.pdf', tagged)], [{ source: 0, page: 0 }]));
    expect(r.lost).toEqual(expect.arrayContaining([expect.stringMatching(/screen readers/), expect.stringMatching(/page numbers/)]));
    // A plain file loses nothing.
    expect(ok(await buildPdf(P, [src('a.pdf', A)], [{ source: 0, page: 0 }])).lost).toEqual([]);
  });

  it('keeps one file\'s title, and says that a merge has none', async () => {
    const titled = await makeDoc('H', [A4], (d) => { d.setTitle('Quarterly report'); d.setAuthor('Sam Lee'); });
    const one = ok(await buildPdf(P, [src('h.pdf', titled)], [{ source: 0, page: 0 }]));
    expect((await PDFDocument.load(one.bytes)).getTitle()).toBe('Quarterly report');
    expect(one.lost).toEqual([]);
    const two = ok(await buildPdf(P, [src('h.pdf', titled), src('a.pdf', A)], [{ source: 0, page: 0 }, { source: 1, page: 0 }]));
    expect(two.lost.join(' ')).toMatch(/title, author/);
    expect((await PDFDocument.load(two.bytes)).getTitle()).toBeUndefined();
  });
});

describe('files that are protected, signed or damaged', () => {
  const find = (name: string) => corpus.cases.find((c) => c.name === name)!;
  const one = (c: { bytes: Uint8Array; password?: string }, password = c.password, opts = {}) =>
    buildPdf(P, [src('x.pdf', A), src('y.pdf', c.bytes, password)], [{ source: 0, page: 0 }, { source: 1, page: 0 }], opts);

  it('refuses a signed file, naming which one, and builds it without the signature only when told to', async () => {
    expect(await one(find('signed'))).toMatchObject({ status: 'error', error: 'signed', source: 1 });
    const r = ok(await one(find('signed'), '', { allowSigned: true }));
    expect(r.lost.join(' ')).toMatch(/digital signature was removed/);
    expect(r.bytes.length).toBeGreaterThan(0);
    const d = await PDFDocument.load(r.bytes);
    expect(d.catalog.get(N('AcroForm'))).toBeUndefined();
    expect(view(r.bytes).pages).toBe(2);
  });

  it('refuses a file its author locked, with or without its password', async () => {
    expect(await one(find('owner-locked'))).toMatchObject({ status: 'error', error: 'locked', source: 1 });
    expect(await one(find('password-and-restricted'))).toMatchObject({ status: 'error', error: 'locked' });
  });

  it('asks for a password, rejects a wrong one, and opens with the right one', async () => {
    const c = find('password-to-open');
    expect(await one(c, '')).toMatchObject({ status: 'error', error: 'password', source: 1 });
    expect(await one(c, 'nope')).toMatchObject({ status: 'error', error: 'wrong-password' });
    const r = ok(await one(c, 'sesame'));
    // The new file has no password, unless the screen asks for one.
    expect(view(r.bytes).pages).toBe(2);
    expect(view(r.bytes).encrypted).toBe(false);
    expect(labels(r.bytes)[0]).toBe('A1');
    expect(view(r.bytes).text).toContain('Quarterly report');
  });

  it('puts a password on the new file when asked', async () => {
    const r = ok(await one(find('password-to-open'), 'sesame', { outputPassword: 'newpass' }));
    expect(pdfiumView(P, r.bytes)).toBeNull();
    expect(view(r.bytes, 'newpass').pages).toBe(2);
    expect(view(r.bytes, 'newpass').encrypted).toBe(true);
  });

  it('refuses a file that is damaged', async () => {
    expect(await one(find('damaged-truncated'))).toMatchObject({ status: 'error', error: 'damaged', source: 1 });
    expect(await one(find('damaged-not-a-pdf'))).toMatchObject({ status: 'error', error: 'damaged' });
  });
});

describe('big files', () => {
  it('rebuilds 220 pages, reversed, in a few seconds, and keeps every page', async () => {
    const big = corpus.cases.find((c) => c.name === 'many-pages-text')!;
    const refs = Array.from({ length: 220 }, (_, i) => ({ source: 0, page: 219 - i, rotate: i % 2 ? 90 : 0 }));
    const t = performance.now();
    const r = ok(await buildPdf(P, [src('big.pdf', big.bytes)], refs));
    const seconds = (performance.now() - t) / 1000;
    console.log(`220 pages rebuilt in ${seconds.toFixed(2)} s; ${big.bytes.length} bytes in, ${r.bytes.length} out`);
    expect(seconds).toBeLessThan(10);
    expect(r.pages).toBe(220);
    const order = [...view(r.bytes).text.matchAll(/Section (\d+)/g)].map((m) => Number(m[1]));
    expect(order).toEqual(Array.from({ length: 220 }, (_, i) => 220 - i));
    expect(r.bytes.length).toBeLessThan(big.bytes.length * 1.2);
  }, 60_000);

  it('merges the whole shared test set that can be merged, in one file', async () => {
    const usable = corpus.cases.filter((c) => c.expect === 'edit' && c.name !== 'many-pages-text');
    const sources = usable.map((c) => src(`${c.name}.pdf`, c.bytes, c.password));
    const counts = sources.map((s) => (pdfInfo(P, s.bytes, s.password ?? '') as { pages: number }).pages);
    const refs = counts.flatMap((n, s) => Array.from({ length: n }, (_, page) => ({ source: s, page })));
    const r = ok(await buildPdf(P, sources, refs));
    expect(view(r.bytes).pages).toBe(refs.length);
    expect(await pageLeaves(r.bytes)).toBe(refs.length);
  }, 60_000);
});

describe('hostile files', () => {
  /** A tree whose every node lists the same child `fan` times, `depth` levels deep. */
  const repeatTree = (d: PDFDocument, depth: number, fan: number, leaf: PDFDict) => {
    const ctx = d.context;
    let node: PDFRef = ctx.register(leaf);
    for (let i = 0; i < depth; i++) node = ctx.register(ctx.obj({ Kids: Array.from({ length: fan }, () => node) }));
    return node;
  };

  it('a named-destination tree that repeats a node does not hang the build', async () => {
    const bytes = await makeDoc('H', [A4, A4], (d) => {
      const ctx = d.context;
      const pages = d.getPages();
      const leaf = ctx.obj({ Names: [PDFString.of('here'), [pages[1].ref, 'Fit']] }) as PDFDict;
      d.catalog.set(N('Names'), ctx.obj({ Dests: repeatTree(d, 12, 40, leaf) }));
      pages[0].node.set(N('Annots'), ctx.obj([ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Link', Rect: [10, 10, 100, 40], Dest: PDFString.of('here') }))]));
    });
    const r = ok(await buildPdf(P, [src('h.pdf', bytes)], [{ source: 0, page: 0 }, { source: 0, page: 1 }]));
    expect(labels(r.bytes)).toEqual(['H1', 'H2']);
  }, 15_000);

  it('a form field tree that repeats a node does not hang the build', async () => {
    const bytes = await makeDoc('F', [A4, A4], (d) => {
      const ctx = d.context;
      const page = d.getPages()[0];
      const widget = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Tx', T: PDFString.of('name'), Rect: [10, 10, 200, 40], P: page.ref }));
      page.node.set(N('Annots'), ctx.obj([widget]));
      let node: PDFRef = widget;
      for (let i = 0; i < 16; i++) node = ctx.register(ctx.obj({ Kids: Array.from({ length: 40 }, () => node) }));
      d.catalog.set(N('AcroForm'), ctx.obj({ Fields: [node] }));
    });
    const r = ok(await buildPdf(P, [src('f.pdf', bytes)], [{ source: 0, page: 0 }]));
    expect(labels(r.bytes)).toEqual(['F1']);
  }, 15_000);
});
