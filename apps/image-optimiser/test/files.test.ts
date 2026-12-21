import { describe, expect, test } from 'vitest';
import JSZip from 'jszip';
import { zipBlob, saveToFolder } from '../src/tool/files';
import { createSession, type PoolLike } from '../src/tool/session.svelte';
import type { PoolJob } from '../src/lib/workerPool';
import type { OptimiseResult } from '../src/core/types';

// Every job comes back as WebP, as under the Website goal.
const webpPool = (): PoolLike => ({
  submit: async (j: PoolJob): Promise<OptimiseResult> => ({
    name: j.name, outName: 'from-the-worker.webp', status: 'ok', action: '', resized: false, compressed: true,
    converted: true, origDims: [10, 10], newDims: [10, 10], origBytes: j.bytes.length, newBytes: 3,
    outBytes: new Uint8Array([1, 2, j.name.length]), outType: 'image/webp', message: '',
  }),
  terminate() {},
});

async function twoPhotos() {
  const s = createSession({ createPool: webpPool, persist: false, track: () => {} });
  await s.addFiles([new File([new Uint8Array(100)], 'photo.jpg'), new File([new Uint8Array(100)], 'photo.png')]);
  return s;
}

describe('saving every row', () => {
  test('the ZIP has one entry per row, under the names the rows show', async () => {
    const s = await twoPhotos();
    const zip = await JSZip.loadAsync(await (await zipBlob(s.results))!.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['scaled_photo.webp', 'scaled_photo-2.webp']);
    expect(s.results.map((r) => r?.outName)).toEqual(['scaled_photo.webp', 'scaled_photo-2.webp']);
    s.destroy();
  });

  // A folder like the browser's: getFileHandle throws NotFoundError for a missing name unless create is set.
  function fakeDir(existing: Record<string, string> = {}) {
    const files = new Map<string, string>(Object.entries(existing));
    const dir = {
      files,
      async getFileHandle(name: string, o?: { create: boolean }) {
        if (!files.has(name)) {
          if (!o?.create) throw Object.assign(new Error('not found'), { name: 'NotFoundError' });
          files.set(name, '');
        }
        return {
          async createWritable() {
            return { async write(d: BlobPart) { files.set(name, String(d)); }, async close() {} };
          },
        };
      },
    };
    return dir;
  }

  test('saving to a folder writes one file per row, so the count it reports is true', async () => {
    const s = await twoPhotos();
    const dir = fakeDir();
    (globalThis as any).window = { showDirectoryPicker: async () => dir };
    try {
      expect(await saveToFolder(s.results)).toBe(2);
    } finally {
      delete (globalThis as any).window;
    }
    expect([...dir.files.keys()]).toEqual(['scaled_photo.webp', 'scaled_photo-2.webp']);
    s.destroy();
  });

  test('saving never replaces a file that is already in the folder', async () => {
    const s = await twoPhotos();
    const dir = fakeDir({ 'scaled_photo.webp': 'mine', 'scaled_photo-2.webp': 'also mine' });
    (globalThis as any).window = { showDirectoryPicker: async () => dir };
    try {
      expect(await saveToFolder(s.results)).toBe(2);
    } finally {
      delete (globalThis as any).window;
    }
    expect(dir.files.get('scaled_photo.webp')).toBe('mine');
    expect(dir.files.get('scaled_photo-2.webp')).toBe('also mine');
    expect([...dir.files.keys()]).toEqual(['scaled_photo.webp', 'scaled_photo-2.webp', 'scaled_photo-3.webp', 'scaled_photo-2-2.webp']);
    s.destroy();
  });

  test('nothing to save makes no ZIP', async () => {
    expect(await zipBlob([undefined])).toBeNull();
  });
});
