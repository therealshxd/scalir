// The PDF session with a fake worker: order, purposes, passwords, size limit, cancel and stale replies.
import { describe, it, expect, vi } from 'vitest';
import { createPdfSession, isPdf, type PdfWorkerLike } from '../src/tool/pdfSession.svelte';
import type { PdfWorkerRequest, PdfWorkerResponse } from '../src/lib/pdf.worker';
import type { PdfResult } from '../src/pdf/compress';

type Reply = (req: Extract<PdfWorkerRequest, { kind: 'compress' }>) => Partial<PdfResult>;

function fakeWorker(reply: Reply, opts: { manual?: boolean } = {}) {
  const seen: PdfWorkerRequest[] = [];
  const held: (() => void)[] = [];
  let terminated = 0;
  const listeners = new Set<(e: { data: PdfWorkerResponse }) => void>();
  const w: PdfWorkerLike = {
    postMessage(m) {
      seen.push(m);
      const send = () => {
        const data: PdfWorkerResponse = m.kind === 'compress'
          ? { id: m.id, kind: 'compress', result: { ...base(m.name, m.bytes.length), ...reply(m) } as never }
          : { id: m.id, kind: 'preview', png: new Uint8Array([1]) };
        for (const l of [...listeners]) l({ data });
      };
      if (opts.manual) held.push(send); else queueMicrotask(send);
    },
    addEventListener(t, l) { if (t === 'message') listeners.add(l); },
    removeEventListener(t, l) { if (t === 'message') listeners.delete(l); },
    terminate() { terminated++; },
  };
  return { w, seen, held, get terminated() { return terminated; } };
}

const base = (name: string, size: number) => ({
  name, outName: name, status: 'ok' as const, action: 'compressed', resized: false, compressed: true, converted: false,
  origDims: [0, 0] as [number, number], newDims: [0, 0] as [number, number], origBytes: size, newBytes: Math.round(size / 2),
  outType: 'application/pdf', message: '', outBytes: new Uint8Array(1),
});

const file = (name: string, size = 100, type = 'application/pdf') => new File([new Uint8Array(size)], name, { type });

const make = (reply: Reply = () => ({}), extra: { maxBytes?: number; manual?: boolean } = {}) => {
  const fake = fakeWorker(reply, extra);
  const track = vi.fn();
  const s = createPdfSession({ createWorker: () => fake.w, persist: false, maxBytes: extra.maxBytes ?? 1e9, track });
  return { s, fake, track };
};

describe('pdf session', () => {
  it('knows a PDF by its type or its name', () => {
    expect(isPdf({ name: 'a.PDF' })).toBe(true);
    expect(isPdf({ name: 'scan', type: 'application/pdf' })).toBe(true);
    expect(isPdf({ name: 'photo.jpg', type: 'image/jpeg' })).toBe(false);
  });

  it('compresses PDFs in the order added, ignores other files, and counts the batch', async () => {
    const { s, fake, track } = make();
    await s.addFiles([file('a.pdf'), file('b.jpg', 10, 'image/jpeg'), file('c.pdf')]);
    expect(s.queue.map((q) => q.name)).toEqual(['a.pdf', 'c.pdf']);
    expect(fake.seen.map((m) => m.kind === 'compress' && m.name)).toEqual(['a.pdf', 'c.pdf']);
    expect(s.results.every((r) => r?.status === 'ok')).toBe(true);
    expect(s.processing).toBe(false);
    expect(track).toHaveBeenCalledWith('pdf-compressed', { goal: 'email', count: 2 });
  });

  it('counts only the PDFs each run finished', async () => {
    const { s, track } = make();
    await s.addFiles([file('a.pdf'), file('b.pdf'), file('c.pdf')]);
    await s.addFiles([file('d.pdf'), file('e.pdf')]);
    expect(track.mock.calls.filter(([e]) => e === 'pdf-compressed').map(([, d]) => d.count)).toEqual([3, 2]);
  });

  it('never reads a file that is too big into memory', async () => {
    const { s } = make(undefined, { maxBytes: 50 });
    const big = file('huge.pdf', 100);
    const read = vi.spyOn(big, 'arrayBuffer');
    await s.addFiles([big]);
    expect(read).not.toHaveBeenCalled();
    expect(s.queue[0].size).toBe(100);
  });

  it('draws previews again after a stop', async () => {
    globalThis.URL.createObjectURL ??= (() => 'blob:x') as never;
    globalThis.URL.revokeObjectURL ??= (() => {}) as never;
    const { s, fake } = make();
    await s.addFiles([file('a.pdf')]);
    await s.preview(0, 'before');
    s.cancel();
    await s.preview(0, 'before');
    expect(fake.seen.filter((m) => m.kind === 'preview')).toHaveLength(2);
  });

  it('marks a kept original so the queue says so', async () => {
    const { s } = make(() => ({ action: 'kept', newBytes: 100 }));
    await s.addFiles([file('a.pdf')]);
    expect(s.results[0]?.kept).toBe(true);
  });

  it('runs everything again on a new purpose', async () => {
    const { s, fake } = make();
    await s.addFiles([file('a.pdf')]);
    s.setGoal('print');
    await vi.waitFor(() => expect(s.processing).toBe(false));
    const goals = fake.seen.filter((m) => m.kind === 'compress').map((m) => (m as { goal: string }).goal);
    expect(goals).toEqual(['email', 'print']);
    expect(s.results[0]?.status).toBe('ok');
  });

  it('refuses a file too big for the device without sending it to the worker', async () => {
    const { s, fake } = make(undefined, { maxBytes: 50 });
    await s.addFiles([file('huge.pdf', 100)]);
    expect(fake.seen).toHaveLength(0);
    expect(s.results[0]?.status).toBe('error');
    expect(s.results[0]?.message).toMatch(/more than this device/);
  });

  it('retries a locked file with its password, and uses it again for a new purpose', async () => {
    const { s, fake } = make((m) => (m.password === 'sesame' ? {} : { status: 'error' as const, refusal: 'password' as const, message: 'needs password' }));
    await s.addFiles([file('a.pdf')]);
    expect(s.results[0]?.refusal).toBe('password');
    await s.unlock(0, 'sesame');
    expect(s.results[0]?.status).toBe('ok');
    s.setGoal('web');
    await vi.waitFor(() => expect(s.results[0]?.status).toBe('ok'));
    const last = fake.seen.filter((m) => m.kind === 'compress').at(-1) as { password?: string };
    expect(last.password).toBe('sesame');
  });

  it('stops on cancel, and a late reply never lands', async () => {
    const { s, fake } = make(undefined, { manual: true });
    const run = s.addFiles([file('a.pdf'), file('b.pdf')]);
    await vi.waitFor(() => expect(fake.held).toHaveLength(1));
    s.cancel();
    fake.held[0]();
    await run;
    expect(fake.terminated).toBe(1);
    expect(s.processing).toBe(false);
    expect(s.results).toEqual([undefined, undefined]);
  });

  it('forgets files and passwords on reset', async () => {
    const { s } = make();
    await s.addFiles([file('a.pdf')]);
    await s.unlock(0, 'x');
    s.reset();
    expect(s.queue).toEqual([]);
    expect(s.results).toEqual([]);
  });

  it('draws previews through the worker, once per result', async () => {
    globalThis.URL.createObjectURL ??= (() => 'blob:x') as never;
    const { s, fake } = make();
    await s.addFiles([file('a.pdf')]);
    const a = await s.preview(0, 'before');
    const b = await s.preview(0, 'before');
    expect(a).toBe(b);
    expect(fake.seen.filter((m) => m.kind === 'preview')).toHaveLength(1);
    expect(await s.preview(0, 'after')).toBeTruthy();
  });
});
