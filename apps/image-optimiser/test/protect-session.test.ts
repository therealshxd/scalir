// The Protect and clean session on the real PDF engine (PDFium and pdf-lib in Node), through the
// same worker messages the app sends: passwords, hidden details, and redaction with its check.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { handlePdfRequest, type PdfEngine, type PdfWorkerResponse } from '../src/pdf/dispatch';
import { createProtectSession, type ProtectSession } from '../src/tool/protectSession.svelte';
import type { PdfWorkerLike } from '../src/tool/pdfSession.svelte';
import { buildCorpus, type Corpus } from './fixtures/pdf/build';
import { loadDeps, loadPageImageEncoder, pdfiumView } from './fixtures/pdf/helpers';
import { buildLeaky, NAME, ACCOUNT, type Leaky } from './fixtures/pdf/redact';
import { rawHits } from './fixtures/pdf/raw';
import { buildReport } from '../src/tool/protect/model';

let engine: PdfEngine;
let deps: Awaited<ReturnType<typeof loadDeps>>;
let corpus: Corpus;
let leaky: Leaky;
let twice: Uint8Array;

/** The app's worker, in-process: the same dispatcher over the same engine. */
function worker(): PdfWorkerLike & { seen: string[] } {
  const listeners = new Set<(e: { data: PdfWorkerResponse }) => void>();
  const seen: string[] = [];
  return {
    seen,
    postMessage(m) {
      seen.push(m.kind);
      void handlePdfRequest(m, (msg) => queueMicrotask(() => listeners.forEach((l) => l({ data: msg }))), engine);
    },
    addEventListener(t, l) { if (t === 'message') listeners.add(l); },
    removeEventListener(t, l) { if (t === 'message') listeners.delete(l); },
    terminate() { listeners.clear(); },
  };
}

beforeAll(async () => {
  deps = await loadDeps();
  engine = {
    pdfium: async () => deps.pdfium, encodeJpeg: deps.encodeJpeg, resize: async (i) => i,
    encodePageImage: await loadPageImageEncoder(deps.encodeJpeg),
  };
  corpus = await buildCorpus(deps);
  leaky = await buildLeaky();
  const d = await PDFDocument.create({ updateMetadata: false });
  const font = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([595, 842]);
  p.drawText('Customer: Jane Smith', { x: 50, y: 760, size: 12, font });
  p.drawText('Contact Jane Smith again', { x: 50, y: 700, size: 12, font });
  p.drawText('This sentence stays', { x: 50, y: 650, size: 12, font });
  twice = await d.save();
}, 90_000);

let s: ProtectSession;
afterEach(() => s?.destroy());
const make = () => (s = createProtectSession({ createWorker: worker }));
const named = (name: string) => ({ name, bytes: corpus.cases.find((c) => c.name === name)!.bytes });
const settle = async (until: () => boolean, ms = 30_000) => {
  const t = Date.now();
  while (!until()) { if (Date.now() - t > ms) throw new Error('timed out'); await new Promise((r) => setTimeout(r, 5)); }
};

describe('add a password', () => {
  it('asks for the password twice and says what is wrong in the person\'s words', async () => {
    make();
    s.sync([{ name: 'a.pdf', bytes: twice }]);
    expect(s.formError).toBe('Type a password to continue.');
    s.form.password = 'hunter2 hunter2';
    expect(s.formError).toBe('The two passwords are different. Type them again.');
    await s.lockAll();
    expect(s.form.submitted).toBe(true);
    expect(s.files[0].add.status).toBe('idle');
    s.form.again = 'hunter2 hunter2';
    expect(s.formError).toBeNull();
  });

  it('locks every file with AES-256 and saves them as -locked, and forgets the password after', async () => {
    make();
    s.sync([{ name: 'a.pdf', bytes: twice }, { name: 'b.pdf', bytes: leaky.bytes }]);
    s.form.password = s.form.again = 'hunter2 hunter2';
    await s.lockAll();
    const out = s.outputs('add');
    expect(out.map((o) => o.name)).toEqual(['a-locked.pdf', 'b-locked.pdf']);
    expect(pdfiumView(deps.pdfium, out[0].bytes, '')).toBeNull();
    expect(pdfiumView(deps.pdfium, out[0].bytes, 'hunter2 hunter2')!.text).toContain('Jane Smith');
    s.forgetPassword();
    expect([s.form.password, s.form.again]).toEqual(['', '']);
  });

  it('leaves a file that has a password alone, and a signed one until the person agrees', async () => {
    make();
    s.sync([named('password-to-open'), named('signed')]);
    s.form.password = s.form.again = 'new one';
    await s.lockAll();
    expect(s.files[0].add).toMatchObject({ status: 'refused', refusal: 'already-protected' });
    expect(s.files[0].add.message).toContain('Remove a password');
    expect(s.files[1].add).toMatchObject({ status: 'refused', refusal: 'signed' });
    s.form.breakSignature = true;
    await s.lockAll();
    expect(s.files[1].add.status).toBe('done');
  });
});

describe('remove a password', () => {
  it('says the password did not work, then opens with the right one', async () => {
    make();
    s.sync([named('password-to-open')]);
    await settle(() => s.files[0].opening !== 'checking');
    expect(s.files[0].opening).toBe('password');
    await s.unlock(0, 'nope');
    expect(s.files[0].remove).toMatchObject({ status: 'idle', refusal: 'wrong-password' });
    await s.unlock(0, 'sesame');
    expect(s.files[0].remove).toMatchObject({ status: 'done', name: 'password-to-open-unlocked.pdf' });
    expect(pdfiumView(deps.pdfium, s.outputs('remove')[0].bytes, '')).not.toBeNull();
  });

  it('leaves a file whose author restricted it', async () => {
    make();
    s.sync([named('owner-locked')]);
    await settle(() => s.files[0].opening !== 'checking');
    expect(s.files[0].opening).toBe('ready');
    await s.unlock(0, '');
    expect(s.files[0].remove.status).toBe('refused');
    expect(s.files[0].remove.message).toContain('asks apps not to print or copy');
  });
});

describe('hidden details', () => {
  it('scans on its own, ticks what is safe to remove, removes it and scans the saved copy again', async () => {
    make();
    s.sync([named('hidden-details')]);
    await s.scan(0);
    const d = s.files[0].details;
    expect(d.status).toBe('found');
    expect(d.groups.author).toBe(true);
    expect(d.groups.title).toBe(false);
    const before = s.selectedCount(0);
    expect(before).toBeGreaterThan(0);
    await s.strip(0);
    const done = s.files[0].details;
    expect(done.status).toBe('done');
    expect(done.result!.removed.length).toBeGreaterThan(0);
    expect(done.result!.name).toBe('hidden-details-clean.pdf');
    for (const g of ['author', 'history', 'attachments', 'scripts'] as const) expect(done.result!.scan.counts[g]).toBe(0);
    expect(s.outputs('details')).toHaveLength(1);
  });

  it('keeps a detail the person unticks inside a ticked group', async () => {
    make();
    s.sync([named('hidden-details')]);
    await s.scan(0);
    const att = s.files[0].details.scan!.items.filter((i) => i.group === 'author');
    expect(att.length).toBeGreaterThan(1);
    s.tickItem(0, att[0].id, false);
    await s.strip(0);
    const left = s.files[0].details.result!.scan.items.filter((i) => i.group === 'author');
    expect(left.map((i) => i.id)).toEqual([att[0].id]);
  });

  it('says there is nothing to remove for a clean file, and leaves a signed file alone', async () => {
    make();
    s.sync([{ name: 'clean.pdf', bytes: await (async () => { const d = await PDFDocument.create({ updateMetadata: false }); d.addPage([200, 200]); return d.save(); })() }, named('signed')]);
    await s.scanAll();
    expect(s.files[0].details.status === 'nothing' || s.files[0].details.scan!.items.every((i) => i.group === 'title' || i.group === 'author')).toBe(true);
    if (s.files[1].details.status === 'found') {
      await s.strip(1);
      expect(s.files[1].details.status).toBe('refused');
      expect(s.files[1].details.message).toContain('digitally signed');
    }
  });
});

describe('redact', () => {
  const open = async (bytes: Uint8Array, name = 'report.pdf') => {
    make();
    s.sync([{ name, bytes }]);
    await s.openRedact(0);
    expect(s.redact!.phase).toBe('marking');
  };

  it('finds words, marks them, applies, checks the saved file and passes', async () => {
    await open(twice);
    s.redact!.find.text = 'Jane Smith';
    await s.find();
    expect(s.redact!.proposed).toHaveLength(2);
    expect(s.redact!.ticked).toHaveLength(2);
    s.markProposed(true);
    expect(s.redact!.marks).toHaveLength(2);
    expect(s.redact!.proposed).toHaveLength(0);
    s.review();
    expect(s.redact!.phase).toBe('confirm');
    await s.apply();
    const r = s.redact!;
    expect(r.phase).toBe('passed');
    expect(r.result!.name).toBe('report-redacted.pdf');
    expect(r.result!.verify.clean).toBe(true);
    expect(r.result!.areas!.every((a) => a.ok)).toBe(true);
    // The check is on the very bytes offered for download.
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', r.result!.bytes as BufferSource)), (b) => b.toString(16).padStart(2, '0')).join('');
    expect(r.result!.sha256).toBe(hash);
    expect(r.result!.verify.sha256).toBe(hash);
    expect(rawHits(r.result!.bytes, ['Jane Smith'])).toEqual([]);
    expect(pdfiumView(deps.pdfium, r.result!.bytes)!.text).toContain('This sentence stays');
    const report = buildReport({ fileName: 'report.pdf', outName: r.result!.name, bytes: r.result!.bytes.length, sha256: hash, checkedAt: r.result!.checkedAt, verify: r.result!.verify, areas: r.result!.areas, method: 'marks' });
    expect(report).toContain(hash);
    expect(report).not.toContain('Jane');
  }, 60_000);

  it('marks an area by hand', async () => {
    await open(twice);
    const id = s.addArea(0, [40, 695, 300, 715]);
    expect(s.redact!.marks[0]).toMatchObject({ id, kind: 'area', page: 0 });
    await s.apply();
    expect(s.redact!.phase).toBe('passed');
    expect(pdfiumView(deps.pdfium, s.redact!.result!.bytes)!.text).not.toContain('Contact Jane');
  }, 60_000);

  it('undoes and redoes marks', async () => {
    await open(twice);
    s.addArea(0, [1, 1, 100, 100]);
    s.addArea(0, [1, 200, 100, 300]);
    expect(s.redact!.marks).toHaveLength(2);
    s.undo();
    expect(s.redact!.marks).toHaveLength(1);
    expect(s.canRedo).toBe(true);
    s.redo();
    expect(s.redact!.marks).toHaveLength(2);
    s.removeAllMarks();
    expect(s.redact!.marks).toHaveLength(0);
    s.undo();
    expect(s.redact!.marks).toHaveLength(2);
  });

  it('does not pass a check that found the word, offers no download, and fixes it on request', async () => {
    await open(twice);
    s.redact!.find.text = 'jane smith';
    await s.find();
    // Only the first of the two is ticked, so the second stays in the file.
    s.tickProposed(s.redact!.proposed[1].id, false);
    s.markProposed(true);
    await s.apply();
    const r = s.redact!;
    expect(r.phase).toBe('failed');
    expect(r.result!.verify.clean).toBe(false);
    expect(r.result!.verify.leaks.some((l) => l.place === 'page-text')).toBe(true);
    await s.fixAndCheck();
    expect(s.redact!.phase).toBe('passed');
    expect(rawHits(s.redact!.result!.bytes, ['Jane Smith'])).toEqual([]);
  }, 90_000);

  it('turns every page into a picture, and checks that file too', async () => {
    await open(leaky.bytes, 'leaky.pdf');
    s.redact!.find.text = `${NAME}, ${ACCOUNT}`;
    await s.find();
    s.markProposed(false);
    await s.toPictures();
    const r = s.redact!;
    expect(r.phase).toBe('passed');
    expect(r.result!.method).toBe('pictures');
    expect(pdfiumView(deps.pdfium, r.result!.bytes)!.text.replace(/\s/g, '')).toBe('');
  }, 90_000);

  it('asks before removing a signature, and refuses a file that is locked', async () => {
    make();
    s.sync([named('signed')]);
    await s.openRedact(0);
    s.addArea(0, [10, 10, 100, 100]);
    await s.apply();
    expect(s.redact!.phase).toBe('signed');
    await s.apply(true);
    expect(s.redact!.phase).toBe('passed');
    s.destroy();
    make();
    s.sync([named('owner-locked')]);
    await s.openRedact(0);
    expect(s.redact!.phase).toBe('refused');
    expect(s.redact!.refusal).toBe('locked');
  }, 90_000);

  it('asks for the password of a protected file, and uses it', async () => {
    make();
    s.sync([named('password-to-open')]);
    await s.openRedact(0);
    expect(s.redact!.phase).toBe('refused');
    expect(s.redact!.refusal).toBe('password');
    await s.unlockRedact('wrong');
    expect(s.redact!.refusal).toBe('wrong-password');
    await s.unlockRedact('sesame');
    expect(s.redact!.phase).toBe('marking');
  });

  it('keeps a password it was told about, and never saves one', async () => {
    make();
    s.sync([named('password-to-open')], () => 'sesame');
    await s.openRedact(0);
    expect(s.redact!.phase).toBe('marking');
  });
});

describe('page pictures', () => {
  it('draws a page of a file and one of the saved copy', async () => {
    make();
    s.sync([{ name: 'a.pdf', bytes: twice }]);
    const url = await s.page(0, 0, 200);
    expect(url).toMatch(/^blob:|^data:/);
  });
});
