// The Organise pages session with a fake worker: reading files, history (100 steps), selection,
// dirty and clean, thumbnails on demand, what is sent to the worker for each way of saving, and
// refusals.
import { describe, it, expect, vi } from 'vitest';
import { createPagesSession, type PagesNotice } from '../src/tool/pagesSession.svelte';
import type { PdfWorkerLike } from '../src/tool/pdfSession.svelte';
import type { PdfWorkerRequest, PdfWorkerResponse } from '../src/lib/pdf.worker';

interface Fake { pages: number; sizes?: number; signed?: boolean; locked?: boolean; refusal?: 'password' | 'wrong-password' | 'damaged' }

function fakeWorker(files: Record<string, Fake>, opts: { manual?: boolean } = {}) {
  const seen: PdfWorkerRequest[] = [];
  const listeners = new Set<(e: { data: PdfWorkerResponse }) => void>();
  let terminated = 0;
  const send = (data: PdfWorkerResponse) => { for (const l of [...listeners]) l({ data }); };
  const bytesName = (b: Uint8Array) => new TextDecoder().decode(b);
  const bytes = (name: string) => new TextEncoder().encode(name);
  const w: PdfWorkerLike = {
    postMessage(m) {
      seen.push(m);
      queueMicrotask(() => {
        if (m.kind === 'info') {
          const f = files[bytesName(m.bytes)];
          if (f?.refusal === 'password' && m.password && m.password !== 'sesame') return send({ id: m.id, kind: 'info', info: { status: 'error', refusal: 'wrong-password' } });
          if (f?.refusal && !(f.refusal === 'password' && m.password === 'sesame')) return send({ id: m.id, kind: 'info', info: { status: 'error', refusal: f.refusal } });
          return send({ id: m.id, kind: 'info', info: { status: 'ok', pages: f.pages, sizes: Array.from({ length: f.pages }, () => ({ width: 600, height: 800, rotation: 0 as const })), signed: !!f.signed, locked: !!f.locked, encrypted: false } });
        }
        if (m.kind === 'thumbs') {
          for (const p of m.pages) send({ id: m.id, kind: 'thumb', thumb: { page: typeof p === 'number' ? p : p.page, width: 100, height: 130, png: new Uint8Array([1]) } });
          return send({ id: m.id, kind: 'thumbs', result: { status: 'ok', total: 0 } });
        }
        if (m.kind === 'build') {
          return send({ id: m.id, kind: 'build', result: { status: 'ok', bytes: new Uint8Array(10), pages: m.refs.length, kept: ['Each page keeps its own size.'], lost: [] } });
        }
        if (m.kind === 'build-many') {
          m.outputs.forEach((o, i) => send({ id: m.id, kind: 'built', index: i, name: o.name, result: { status: 'ok', bytes: new Uint8Array(5), pages: o.refs.length, kept: [], lost: ['A link was removed.'] } }));
          return send({ id: m.id, kind: 'build-many', count: m.outputs.length });
        }
        if (m.kind === 'images') {
          for (const p of m.options.pages ?? []) { const page = typeof p === 'number' ? p : p.page; send({ id: m.id, kind: 'image', image: { name: 'x', bytes: new Uint8Array([page]), type: 'image/jpeg', page, width: 1, height: 1, clamped: false }, done: 1, of: 1 }); }
          return send({ id: m.id, kind: 'images', result: { status: 'ok', count: m.options.pages?.length ?? 0, failed: [] } });
        }
      });
    },
    addEventListener(t, l) { if (t === 'message') listeners.add(l); },
    removeEventListener(t, l) { if (t === 'message') listeners.delete(l); },
    terminate() { terminated++; },
  };
  return { w, seen, bytes, get terminated() { return terminated; }, opts };
}

const FILES: Record<string, Fake> = {
  'a.pdf': { pages: 3 }, 'b.pdf': { pages: 2 }, 'c.pdf': { pages: 4 },
  'locked.pdf': { pages: 1, locked: true }, 'signed.pdf': { pages: 2, signed: true },
  'secret.pdf': { pages: 2, refusal: 'password' }, 'bad.pdf': { pages: 0, refusal: 'damaged' },
};

function make(extra: { maxBytes?: number; maxPages?: number } = {}) {
  const fake = fakeWorker(FILES);
  const notices: (PagesNotice | null)[] = [];
  const said: string[] = [];
  const s = createPagesSession({
    createWorker: () => fake.w, persist: false, maxBytes: extra.maxBytes ?? 1e9, maxPages: extra.maxPages ?? 5000,
    say: (n) => notices.push(n), announce: (t) => said.push(t), track: vi.fn(),
  });
  const add = (...names: string[]) => s.addBytes(names.map((n) => ({ name: n, bytes: fake.bytes(n) })));
  return { s, fake, notices, said, add };
}
const IMG = { format: 'jpeg' as const, longestSide: 1600, quality: 85 };
const order = (s: ReturnType<typeof make>['s']) => s.items.map((it) => `${s.fileOf(it.file)!.name}:${it.page + 1}`);

describe('adding files', () => {
  it('lays the pages of every file out in the order added, one document', async () => {
    const { s, add } = make();
    await add('a.pdf', 'b.pdf');
    expect(order(s)).toEqual(['a.pdf:1', 'a.pdf:2', 'a.pdf:3', 'b.pdf:1', 'b.pdf:2']);
    expect(s.fileCount).toBe(2);
    expect(s.files.map((f) => [f.name, f.pages, f.status])).toEqual([['a.pdf', 3, 'ok'], ['b.pdf', 2, 'ok']]);
  });

  it('appends later files at the end and says so with a way to go to them', async () => {
    const { s, add, notices } = make();
    await add('a.pdf');
    expect(notices).toEqual([]); // nothing to say for the first file
    await add('b.pdf');
    expect(order(s).slice(3)).toEqual(['b.pdf:1', 'b.pdf:2']);
    const n = notices.at(-1)!;
    expect(n.text).toBe('Added 2 pages from b.pdf at the end.');
    expect(n.actions!.map((a) => a.label)).toEqual(['Go to them']);
    n.actions![0].run();
    expect(s.focusReq.key).toBe(s.items[3].key);
  });

  it('refuses a locked file, says why, and keeps the others', async () => {
    const { s, add, notices } = make();
    await add('a.pdf', 'locked.pdf', 'bad.pdf');
    expect(s.items.length).toBe(3);
    expect(s.files.map((f) => f.status)).toEqual(['ok', 'locked', 'damaged']);
    expect(s.files[1].message).toContain('locked this PDF against changes');
    expect(notices.at(-1)!.text).toBe('2 files could not be added. The others are ready.');
  });

  it('asks for a password, then adds the pages at the end; a wrong one asks again', async () => {
    const { s, add } = make();
    await add('a.pdf', 'secret.pdf');
    expect(s.locked?.name).toBe('secret.pdf');
    expect(s.items.length).toBe(3);
    await s.unlock(s.locked!.id, 'nope');
    expect(s.locked?.status).toBe('wrong-password');
    await s.unlock(s.locked!.id, 'sesame');
    expect(s.locked).toBeUndefined();
    expect(order(s).slice(3)).toEqual(['secret.pdf:1', 'secret.pdf:2']);
  });

  it('keeps a signed file out until it is used anyway, and then builds with allowSigned', async () => {
    const { s, add, fake } = make();
    await add('a.pdf', 'signed.pdf');
    expect(s.signed?.name).toBe('signed.pdf');
    expect(s.items.length).toBe(3);
    await s.useSigned(s.signed!.id);
    expect(s.items.length).toBe(5);
    await s.build(IMG);
    const build = fake.seen.find((m) => m.kind === 'build') as Extract<PdfWorkerRequest, { kind: 'build' }>;
    expect(build.options?.allowSigned).toBe(true);
  });

  it('does not allow signed files unless one was chosen', async () => {
    const { s, add, fake } = make();
    await add('a.pdf');
    await s.build(IMG);
    expect((fake.seen.find((m) => m.kind === 'build') as Extract<PdfWorkerRequest, { kind: 'build' }>).options?.allowSigned).toBeUndefined();
  });

  it('refuses a file that is too big, or too many pages, before it is laid out', async () => {
    const big = make({ maxBytes: 5 });
    await big.s.addBytes([{ name: 'a.pdf', bytes: new Uint8Array(100) }]);
    expect(big.s.files[0].status).toBe('toobig');
    expect(big.s.files[0].message).toContain('more than this device can safely work on');
    expect(big.fake.seen.length).toBe(0); // never sent to the worker

    const many = make({ maxPages: 4 });
    await many.add('a.pdf', 'b.pdf');
    expect(many.s.items.length).toBe(3);
    expect(many.s.files[1].status).toBe('toomany');
    expect(many.s.files[1].message).toBe('This is 2 pages. This device can lay out about 4 at once. Split it in another app first, or try on a computer.');
  });

  it('leaves out and removes files', async () => {
    const { s, add } = make();
    await add('a.pdf', 'locked.pdf', 'b.pdf');
    s.leaveOut(s.files[1].id);
    expect(s.files.map((f) => f.name)).toEqual(['a.pdf', 'b.pdf']);
    s.removeFile(s.files[0].id);
    expect(order(s)).toEqual(['b.pdf:1', 'b.pdf:2']);
    s.undo();
    expect(s.items.length).toBe(5);
  });
});

describe('memory', () => {
  it('a removed file that can still be undone counts against the size limit', async () => {
    const { s, add } = make({ maxBytes: 12 }); // each fake file is 5 bytes
    await add('a.pdf');
    s.removeFile(s.files[0].id);
    await add('b.pdf');
    await add('c.pdf');
    expect(s.files.find((f) => f.name === 'c.pdf')!.status).toBe('toobig');
  });

  it('lets go of a file once no step of the history uses it', async () => {
    const { s, add } = make({ maxBytes: 12 });
    await add('a.pdf');
    s.undo(); // the add is undone, then a new step drops it for good
    await add('b.pdf');
    await add('c.pdf');
    expect(s.files.filter((f) => f.status === 'ok').map((f) => f.name)).toEqual(['b.pdf', 'c.pdf']);
  });
});

describe('editing with history', () => {
  it('selects, rotates, deletes and undoes, naming each step', async () => {
    const { s, add, notices } = make();
    await add('a.pdf', 'b.pdf');
    const [k1, k2, k3] = s.items.map((it) => it.key);
    s.toggle(k1); s.toggle(k2);
    s.rotate(90);
    expect(s.items.slice(0, 3).map((it) => it.rotate)).toEqual([90, 90, 0]);
    expect(s.undoLabel).toBe('rotate 2 pages');
    s.deleteSelected();
    expect(s.items.length).toBe(3);
    expect(s.selected.size).toBe(0);
    expect(notices.at(-1)).toMatchObject({ text: '2 pages deleted.', ms: 8000 });
    expect(notices.at(-1)!.actions![0].label).toBe('Undo');
    s.undo();
    expect(s.items.length).toBe(5);
    expect([...s.selected]).toEqual([k1, k2]); // the restored pages are selected, focus goes to the first
    expect(s.focusReq.key).toBe(k1);
    s.undo();
    expect(s.items.map((it) => it.rotate)).toEqual([0, 0, 0, 0, 0]);
    expect(s.undoLabel).toBe('add 2 files'); // adding the files is a step too: undo takes their pages out again
    s.redo(); s.redo();
    expect(s.items.length).toBe(3);
    expect(s.items[0].key).toBe(k3);
  });

  it('puts focus on the page now at the place of the deleted one, or the last', async () => {
    const { s, add } = make();
    await add('a.pdf');
    const keys = s.items.map((it) => it.key);
    s.toggle(keys[1]); s.deleteSelected();
    expect(s.focusReq.key).toBe(keys[2]);
    s.toggle(keys[2]); s.deleteSelected();
    expect(s.focusReq.key).toBe(keys[0]);
    s.toggle(keys[0]); s.deleteSelected();
    expect(s.focusReq.key).toBeNull();
    expect(s.items.length).toBe(0);
  });

  it('keeps 100 steps and no more', async () => {
    const { s, add } = make();
    await add('a.pdf');
    s.toggle(s.items[0].key);
    for (let i = 0; i < 130; i++) s.rotate(90);
    let undone = 0;
    while (s.canUndo) { s.undo(); undone++; }
    expect(undone).toBe(100);
  });

  it('a new edit after an undo drops the steps that were undone', async () => {
    const { s, add } = make();
    await add('a.pdf');
    s.toggle(s.items[0].key);
    s.rotate(90); s.undo();
    expect(s.canRedo).toBe(true);
    s.rotate(-90);
    expect(s.canRedo).toBe(false);
  });

  it('moves with the buttons, to the ends and to a position, and says where the pages went', async () => {
    const { s, add, said } = make();
    await add('a.pdf', 'b.pdf');
    const k = s.items.map((it) => it.key);
    s.toggle(k[4]);
    s.move(-1);
    expect(s.items.map((it) => it.key)).toEqual([k[0], k[1], k[2], k[4], k[3]]);
    expect(said.at(-1)).toBe('Page moved to position 4 of 5.');
    s.moveTo('start');
    expect(s.items[0].key).toBe(k[4]);
    s.moveTo(3);
    expect(s.items[2].key).toBe(k[4]);
    s.moveTo('end');
    expect(s.items.at(-1)!.key).toBe(k[4]);
    const before = s.canUndo;
    s.move(1); // already last: no step is added
    expect(s.items.at(-1)!.key).toBe(k[4]);
    expect(before).toBe(true);
  });

  it('a drop moves the carried pages before the page it lands on', async () => {
    const { s, add } = make();
    await add('a.pdf', 'b.pdf');
    const k = s.items.map((it) => it.key);
    s.drop(new Set([k[3], k[4]]), k[1]);
    expect(s.items.map((it) => it.key)).toEqual([k[0], k[3], k[4], k[1], k[2]]);
  });

  it('selects by range, by shift and by typed pages, and reports a bad range in place', async () => {
    const { s, add } = make();
    await add('a.pdf', 'b.pdf');
    const k = s.items.map((it) => it.key);
    s.toggle(k[1]);
    s.toggle(k[3], 'range');
    expect([...s.selected].sort()).toEqual([k[1], k[2], k[3]].sort());
    expect(s.selectRange('1, 4-5')).toEqual({ ok: true, count: 3 });
    expect([...s.selected]).toEqual([k[0], k[3], k[4]]);
    expect(s.selectRange('9')).toEqual({ ok: false, error: 'Type pages like 3-7, 10. This document has 5 pages.' });
    expect(s.selected.size).toBe(3); // the last good selection stays
    expect(s.selectRange('x')).toMatchObject({ ok: false });
    s.selectAll();
    expect(s.selected.size).toBe(5);
    s.clearSelection();
    expect(s.selected.size).toBe(0);
  });

  it('starts again only when asked twice, and then everything is as added', async () => {
    const { s, add, notices } = make();
    await add('a.pdf');
    s.toggle(s.items[0].key); s.rotate(90); s.deleteSelected();
    s.startAgain();
    expect(notices.at(-1)!.actions!.map((a) => a.label)).toEqual(['Start again', 'Keep editing']);
    expect(s.items.length).toBe(2);
    notices.at(-1)!.actions![0].run();
    expect(order(s)).toEqual(['a.pdf:1', 'a.pdf:2', 'a.pdf:3']);
    expect(s.items.every((it) => it.rotate === 0)).toBe(true);
  });
});

describe('unsaved edits', () => {
  it('is clean after adding files, dirty after an edit, clean again after saving or undoing back', async () => {
    const { s, add } = make();
    await add('a.pdf');
    expect(s.dirty).toBe(false);
    await add('b.pdf');
    expect(s.dirty).toBe(false); // adding is not an edit to lose
    s.toggle(s.items[0].key);
    s.rotate(90);
    expect(s.dirty).toBe(true);
    s.undo();
    expect(s.dirty).toBe(false);
    s.redo();
    expect(s.dirty).toBe(true);
    s.markSaved();
    expect(s.dirty).toBe(false);
    s.undo();
    expect(s.dirty).toBe(true); // the saved file has the turn; the page no longer does
  });

  it('stays dirty when a file is added after an unsaved edit', async () => {
    const { s, add } = make();
    await add('a.pdf');
    s.toggle(s.items[0].key);
    s.deleteSelected();
    await add('b.pdf');
    expect(s.dirty).toBe(true);
  });

  it('saving only some pages, or pictures of them, does not count as saving the edits', async () => {
    const { s, add } = make();
    await add('a.pdf');
    s.toggle(s.items[0].key);
    s.rotate(90);
    s.setScope('selected');
    s.markSaved();
    expect(s.dirty).toBe(true); // two pages were not in the saved file
    s.setScope('all');
    s.setSaveAs('images');
    s.markSaved();
    expect(s.dirty).toBe(true); // pictures are not the edited PDF
    s.setSaveAs('one');
    s.markSaved();
    expect(s.dirty).toBe(false);
  });

  it('an empty document has nothing to lose', async () => {
    const { s, add } = make();
    await add('a.pdf');
    s.undo(); // takes the add back
    expect(s.items.length).toBe(0);
    expect(s.dirty).toBe(false);
    await add('b.pdf');
    s.removeFile(s.files.find((f) => f.name === 'b.pdf')!.id);
    expect(s.dirty).toBe(false);
  });

  it('a cut is an edit', async () => {
    const { s, add } = make();
    await add('a.pdf');
    s.toggleCut(s.items[1].key);
    expect(s.dirty).toBe(true);
    expect(s.saveAs).toBe('several');
  });
});

describe('saving', () => {
  it('builds one PDF from the page references, named merged.pdf for two files', async () => {
    const { s, add, fake } = make();
    await add('a.pdf', 'b.pdf');
    s.toggle(s.items[1].key); s.rotate(-90); s.clearSelection();
    const out = await s.build(IMG);
    expect(out.ok && out.files.map((f) => f.outName)).toEqual(['merged.pdf']);
    const req = fake.seen.find((m) => m.kind === 'build') as Extract<PdfWorkerRequest, { kind: 'build' }>;
    expect(req.sources.map((x) => x.name)).toEqual(['a.pdf', 'b.pdf']);
    expect(req.refs).toEqual([
      { source: 0, page: 0, rotate: 0 }, { source: 0, page: 1, rotate: 270 }, { source: 0, page: 2, rotate: 0 },
      { source: 1, page: 0, rotate: 0 }, { source: 1, page: 1, rotate: 0 },
    ]);
    expect(out.ok && out.kept).toEqual(['Each page keeps its own size.']);
    expect(s.last?.kept).toEqual(['Each page keeps its own size.']);
    expect(s.building).toBe(false);
  });

  it('names a single file {name}-edited.pdf, and a typed name wins', async () => {
    const { s, add } = make();
    await add('a.pdf');
    expect(s.name).toBe('a-edited');
    s.setName('My: report');
    expect(s.name).toBe('My- report');
    const out = await s.build(IMG);
    expect(out.ok && out.files[0].outName).toBe('My- report.pdf');
    s.setName('');
    expect(s.name).toBe('a-edited');
  });

  it('saves only the selected pages when asked, in the document order', async () => {
    const { s, add, fake } = make();
    await add('a.pdf', 'b.pdf');
    s.selectRange('5, 2');
    s.setScope('selected');
    expect(s.scopedCount).toBe(2);
    await s.build(IMG);
    const req = fake.seen.find((m) => m.kind === 'build') as Extract<PdfWorkerRequest, { kind: 'build' }>;
    expect(req.refs.map((r) => `${r.source}:${r.page}`)).toEqual(['0:1', '1:1']);
    expect(s.summary).toBe('One PDF, 2 pages, merged.pdf');
  });

  it('only the files that have pages left are sent', async () => {
    const { s, add, fake } = make();
    await add('a.pdf', 'b.pdf');
    s.removeFile(s.files[0].id);
    await s.build(IMG);
    const req = fake.seen.find((m) => m.kind === 'build') as Extract<PdfWorkerRequest, { kind: 'build' }>;
    expect(req.sources.map((x) => x.name)).toEqual(['b.pdf']);
    expect(req.refs.every((r) => r.source === 0)).toBe(true);
  });

  it('builds several PDFs from the cuts, one part each, collecting what each lost', async () => {
    const { s, add, fake } = make();
    await add('a.pdf', 'b.pdf', 'c.pdf');
    s.setSaveAs('several');
    s.cuts({ perFile: true });
    expect(s.parts.map((p) => [p.first, p.last])).toEqual([[1, 3], [4, 5], [6, 9]]);
    const out = await s.build(IMG);
    expect(out.ok && out.files.map((f) => f.outName)).toEqual(['merged-part-1.pdf', 'merged-part-2.pdf', 'merged-part-3.pdf']);
    expect(out.ok && out.zipName).toBe('merged.zip');
    expect(out.ok && out.lost).toEqual(['A link was removed.']);
    const req = fake.seen.find((m) => m.kind === 'build-many') as Extract<PdfWorkerRequest, { kind: 'build-many' }>;
    expect(req.outputs.map((o) => o.refs.length)).toEqual([3, 2, 4]);
  });

  it('is one PDF, not a ZIP of one, when there is only one part', async () => {
    const { s, add, fake } = make();
    await add('a.pdf');
    s.setSaveAs('several');
    const out = await s.build(IMG);
    expect(out.ok && out.files.length).toBe(1);
    expect(fake.seen.some((m) => m.kind === 'build')).toBe(true);
  });

  it('draws images in the document order, named by place, with the turns applied', async () => {
    const { s, add, fake } = make();
    await add('a.pdf', 'b.pdf');
    s.toggle(s.items[4].key); s.moveTo('start'); s.rotate(90); s.clearSelection();
    s.setSaveAs('images');
    const out = await s.build({ format: 'webp', longestSide: null, quality: 70 });
    expect(out.ok && out.files.map((f) => f.outName)).toEqual([
      'merged-page-001.webp', 'merged-page-002.webp', 'merged-page-003.webp', 'merged-page-004.webp', 'merged-page-005.webp']);
    // The page moved to the front is first, whichever file's request answered first.
    expect(out.ok && out.files[0].outBytes[0]).toBe(1); // b.pdf page 2 (index 1)
    expect(out.ok && out.zipName).toBe('merged-pages.zip');
    const reqs = fake.seen.filter((m) => m.kind === 'images') as Extract<PdfWorkerRequest, { kind: 'images' }>[];
    expect(reqs.map((r) => r.name)).toEqual(['b.pdf', 'a.pdf']); // files in the order their pages first appear
    expect(reqs[0].options).toMatchObject({ format: 'webp', quality: 70, ppi: 200, pages: [{ page: 1, rotate: 90 }, { page: 0, rotate: 0 }] });
    expect(reqs[0].options.longestSide).toBeUndefined();
  });

  it('uses the goal\'s size for pictures when there is one', async () => {
    const { s, add, fake } = make();
    await add('a.pdf');
    s.setSaveAs('images');
    await s.build(IMG);
    const r = fake.seen.find((m) => m.kind === 'images') as Extract<PdfWorkerRequest, { kind: 'images' }>;
    expect(r.options.longestSide).toBe(1600);
    expect(r.options.ppi).toBeUndefined();
  });

  it('stopping the worker ends a build that was waiting, and the pages are as they were', async () => {
    const { s, add, fake } = make();
    await add('a.pdf');
    fake.w.postMessage = () => {}; // a worker that never answers
    const run = s.build(IMG);
    expect(s.building).toBe(true);
    s.reset();
    expect((await run).ok).toBe(false);
    expect(s.building).toBe(false);
  });

  it('refuses to save no pages', async () => {
    const { s } = make();
    expect(await s.build(IMG)).toEqual({ ok: false, message: 'There are no pages to save.' });
  });

  it('does not edit while a file is being made', async () => {
    const { s, add } = make();
    await add('a.pdf');
    s.toggle(s.items[0].key);
    const run = s.build(IMG);
    expect(s.building).toBe(true);
    s.rotate(90);
    s.deleteSelected();
    expect(s.items.length).toBe(3);
    await run;
    s.rotate(90);
    expect(s.items[0].rotate).toBe(90);
  });
});

describe('thumbnails', () => {
  it('draws a page only when its card asks, once, and keeps the picture', async () => {
    const { s, add, fake } = make();
    const url = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
    await add('a.pdf');
    expect(fake.seen.filter((m) => m.kind === 'thumbs').length).toBe(0);
    s.want(s.items[0].file, 1);
    s.want(s.items[0].file, 2);
    await vi.waitFor(() => expect(s.thumb(s.items[0].file, 2)).toBeTruthy());
    const asked = fake.seen.filter((m) => m.kind === 'thumbs') as Extract<PdfWorkerRequest, { kind: 'thumbs' }>[];
    expect(asked.flatMap((m) => m.pages)).toEqual(expect.arrayContaining([1, 2]));
    expect(asked[0].max).toBe(320);
    expect(s.thumb(s.items[0].file, 1)).toMatchObject({ url: 'blob:x', w: 100, h: 130 });
    const n = fake.seen.length;
    s.want(s.items[0].file, 1); // already drawn
    await Promise.resolve();
    expect(fake.seen.length).toBe(n);
    url.mockRestore();
  });

  it('a page that cannot be drawn is still a page: it has no picture and says so', async () => {
    const fake = fakeWorker(FILES);
    const orig = fake.w.postMessage.bind(fake.w);
    const listeners: ((e: { data: PdfWorkerResponse }) => void)[] = [];
    const add = fake.w.addEventListener.bind(fake.w);
    fake.w.addEventListener = (t, l) => { listeners.push(l); add(t, l); };
    fake.w.postMessage = (m) => {
      if (m.kind !== 'thumbs') return orig(m);
      queueMicrotask(() => {
        for (const l of listeners) l({ data: { id: m.id, kind: 'thumb', thumb: { page: 0, width: 0, height: 0, png: null } } });
        for (const l of listeners) l({ data: { id: m.id, kind: 'thumbs', result: { status: 'ok', total: 3 } } });
      });
    };
    const s = createPagesSession({ createWorker: () => fake.w, persist: false, maxBytes: 1e9, maxPages: 5000, say: () => {}, announce: () => {}, track: () => {} });
    await s.addBytes([{ name: 'a.pdf', bytes: fake.bytes('a.pdf') }]);
    s.want(s.items[0].file, 0);
    await vi.waitFor(() => expect(s.thumb(s.items[0].file, 0)).toEqual({ url: null, w: 0, h: 0 }));
  });
});

describe('zoom and reset', () => {
  it('remembers the zoom on this device', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    const mk = () => createPagesSession({ createWorker: () => fakeWorker(FILES).w, persist: true, maxBytes: 1e9, maxPages: 5000, say: () => {}, announce: () => {}, track: () => {} });
    const a = mk();
    expect(a.zoom).toBe('m');
    a.setZoom('l');
    expect(store.get('scalir:pages-size:v1')).toBe('l');
    expect(mk().zoom).toBe('l');
    vi.unstubAllGlobals();
  });

  it('clearing the queue forgets everything and stops the worker', async () => {
    const { s, add, fake } = make();
    await add('a.pdf');
    s.toggle(s.items[0].key); s.rotate(90);
    s.reset();
    expect(s.items.length).toBe(0);
    expect(s.files.length).toBe(0);
    expect(s.dirty).toBe(false);
    expect(s.canUndo).toBe(false);
    expect(fake.terminated).toBe(1);
  });
});
