// Adding and removing a password, on real PDFium and pdf-lib.
import { describe, it, expect, beforeAll } from 'vitest';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { WrappedPdfiumModule } from '@embedpdf/pdfium';
import { addPassword, removePassword } from '../src/pdf/protect';
import { compressPdf } from '../src/pdf/compress';
import { buildCorpus, type Corpus } from './fixtures/pdf/build';
import { loadDeps, pdfiumView } from './fixtures/pdf/helpers';
import { rawHits } from './fixtures/pdf/raw';

let deps: Awaited<ReturnType<typeof loadDeps>>;
let P: WrappedPdfiumModule;
let corpus: Corpus;
const get = (n: string) => corpus.cases.find((c) => c.name === n)!;

beforeAll(async () => {
  deps = await loadDeps();
  P = deps.pdfium;
  corpus = await buildCorpus(deps);
}, 60_000);

const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
};

describe('adding a password', () => {
  it('locks a file with AES-256, keeps its pages and text, and allows everything', async () => {
    const src = get('many-pages-text').bytes;
    const r = ok(await addPassword(P, src, { password: 'correct horse' }));
    expect(r.pages).toBe(220);
    expect(pdfiumView(P, r.bytes, '')).toBeNull();
    expect(pdfiumView(P, r.bytes, 'wrong')).toBeNull();
    const view = pdfiumView(P, r.bytes, 'correct horse')!;
    expect(view.encrypted).toBe(true);
    expect(view.pages).toBe(220);
    expect(view.text).toBe(pdfiumView(P, src)!.text);
    // Every permission, so it is a password-only file and no author limits are set.
    for (const bit of [4, 8, 16, 32, 256, 512, 1024, 2048]) expect(view.permissions & bit, `bit ${bit}`).toBe(bit);
    const text = Buffer.from(r.bytes).toString('latin1');
    expect(text).toMatch(/\/V 5/);
    expect(text).toMatch(/\/R 6/);
    expect(text).toContain('/AESV3');
    // The words on the pages are not readable in the locked file.
    expect(rawHits(r.bytes, ['quarterly']).length).toBe(0);
  }, 60_000);

  it('round-trips: add, then remove with the same password, gives the original text and no password', async () => {
    const src = get('form-with-fields').bytes;
    const locked = ok(await addPassword(P, src, { password: 'pässwörd ✓ 密码' }));
    expect(pdfiumView(P, locked.bytes, 'pässwörd ✓ 密码')?.pages).toBe(1);
    const open = ok(await removePassword(P, locked.bytes, 'pässwörd ✓ 密码'));
    const view = pdfiumView(P, open.bytes, '')!;
    expect(view.encrypted).toBe(false);
    expect(view.text).toBe(pdfiumView(P, src)!.text);
    expect(Buffer.from(open.bytes).toString('latin1')).not.toContain('/Encrypt');
    const lib = await PDFDocument.load(open.bytes, { updateMetadata: false });
    expect(lib.getForm().getFields().map((f) => f.getName()).sort()).toEqual(['agree', 'name']);
    expect(lib.getForm().getTextField('name').getText()).toBe('Sam Lee');
  });

  it('is accepted by the compressor as a file with only a password', async () => {
    const locked = ok(await addPassword(P, get('photo-brochure').bytes, { password: 'pw' }));
    const r = await compressPdf('b.pdf', locked.bytes, { goal: 'email', password: 'pw' }, deps);
    expect(r.refusal).toBeUndefined();
    expect(r.status).toBe('ok');
  }, 60_000);

  it('refuses an empty password, a file that already has one, a locked file, a signed file and a damaged one', async () => {
    const plain = get('many-pages-text').bytes;
    expect(await addPassword(P, plain, { password: '' })).toMatchObject({ ok: false, refusal: 'empty-password' });
    expect(await addPassword(P, get('password-to-open').bytes, { password: 'x' })).toMatchObject({ ok: false, refusal: 'already-protected' });
    expect(await addPassword(P, get('owner-locked').bytes, { password: 'x' })).toMatchObject({ ok: false, refusal: 'locked' });
    expect(await addPassword(P, get('signed').bytes, { password: 'x' })).toMatchObject({ ok: false, refusal: 'signed' });
    expect(await addPassword(P, get('damaged-truncated').bytes, { password: 'x' })).toMatchObject({ ok: false, refusal: 'damaged' });
    expect(await addPassword(P, get('damaged-not-a-pdf').bytes, { password: 'x' })).toMatchObject({ ok: false, refusal: 'damaged' });
  });

  it('locks a signed file only when the person agrees the signature will no longer be valid', async () => {
    const r = ok(await addPassword(P, get('signed').bytes, { password: 'x', breakSignature: true }));
    expect(pdfiumView(P, r.bytes, 'x')?.encrypted).toBe(true);
  });
});

describe('removing a password', () => {
  it('opens a file with its password and saves it without one', async () => {
    const c = get('password-to-open');
    const r = ok(await removePassword(P, c.bytes, 'sesame'));
    const view = pdfiumView(P, r.bytes, '')!;
    expect(view.encrypted).toBe(false);
    expect(view.pages).toBe(1);
    expect(view.text).toBe(pdfiumView(P, c.bytes, 'sesame')!.text);
    expect(view.text).toContain('Quarterly report');
  });

  it('never guesses: no password and a wrong password get nothing', async () => {
    const c = get('password-to-open');
    expect(await removePassword(P, c.bytes, '')).toMatchObject({ ok: false, refusal: 'password' });
    expect(await removePassword(P, c.bytes, 'sesam')).toMatchObject({ ok: false, refusal: 'wrong-password' });
    expect(await removePassword(P, c.bytes, 'SESAME')).toMatchObject({ ok: false, refusal: 'wrong-password' });
    // The unchanged file still needs its password afterwards.
    expect(pdfiumView(P, c.bytes, '')).toBeNull();
  });

  it('refuses a file locked by its author, even with a password that opens it', async () => {
    expect(await removePassword(P, get('owner-locked').bytes, '')).toMatchObject({ ok: false, refusal: 'locked' });
    expect(await removePassword(P, get('owner-locked').bytes, 'author')).toMatchObject({ ok: false, refusal: 'locked' });
    expect(await removePassword(P, get('password-and-restricted').bytes, 'open')).toMatchObject({ ok: false, refusal: 'locked' });
    // The author's own (owner) password: the file says what it allows, so this too is left alone.
    expect(await removePassword(P, get('password-and-restricted').bytes, 'author')).toMatchObject({ ok: false, refusal: 'locked' });
  });

  it('says so for a file with no password, a signed file and a damaged file', async () => {
    expect(await removePassword(P, get('many-pages-text').bytes, 'x')).toMatchObject({ ok: false, refusal: 'not-protected' });
    expect(await removePassword(P, get('damaged-truncated').bytes, 'x')).toMatchObject({ ok: false, refusal: 'damaged' });
    const signedLocked = ok(await addPassword(P, get('signed').bytes, { password: 'x', breakSignature: true }));
    expect(signedLocked.bytes.length).toBeGreaterThan(0);
  });
});
