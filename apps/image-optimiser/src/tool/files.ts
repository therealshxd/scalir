// Files in and out of the tool, shared by the embed and the full app: the folder picker
// (Chromium), single downloads, the ZIP, and saving straight to a folder. Nothing here touches
// the network: downloads are object URLs made on the device.
import { SUPPORTED_EXT, extOf } from '../core/rules';
import { freeName } from '../core/naming';

/** What a download needs of a result: a name, a type and bytes. A row of the image tool or of the
 *  PDF compressor is one, and so is a file the page organiser has built. */
export interface Saveable { status: string; outName: string; outBytes?: Uint8Array; outType: string }

export const ACCEPT = ['image/*', ...SUPPORTED_EXT.map((e) => `.${e}`)].join(',');

export type DirHandle = {
  values(): AsyncIterable<{ kind: string; name: string; getFile(): Promise<File> }>;
  getFileHandle(name: string, o?: { create: boolean }): Promise<{
    createWritable(): Promise<{ write(d: BlobPart): Promise<void>; close(): Promise<void> }>;
  }>;
};
type PickerWindow = Window & { showDirectoryPicker?: (o?: { mode?: string }) => Promise<DirHandle> };

export const canPickFolder = typeof window !== 'undefined' && 'showDirectoryPicker' in window;

/**
 * The images in a folder the visitor picks. null when they cancel or the browser has no folder
 * picker; throws when the folder cannot be read.
 */
export async function pickFolderImages(): Promise<File[] | null> {
  const w = window as PickerWindow;
  if (!w.showDirectoryPicker) return null;
  let dir: DirHandle;
  try { dir = await w.showDirectoryPicker(); } catch { return null; } // cancelled
  const files: File[] = [];
  for await (const entry of dir.values()) {
    if (entry.kind === 'file' && SUPPORTED_EXT.includes(extOf(entry.name))) files.push(await entry.getFile());
  }
  return files;
}

export function saveBlob(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}

/** Every finished result that has bytes to save, in queue order. */
export function outputs<T extends Saveable>(results: readonly (T | undefined)[]): T[] {
  return results.filter((r): r is T => !!r && r.status === 'ok' && !!r.outBytes);
}

export function downloadResult(r: Saveable | undefined): void {
  if (!r?.outBytes) return;
  saveBlob(new Blob([r.outBytes as BlobPart], { type: r.outType }), r.outName);
}

/** A ZIP of every output, under the names the rows show (the session keeps them unique). */
export async function zipBlob(results: readonly (Saveable | undefined)[]): Promise<Blob | null> {
  const rows = outputs(results);
  if (!rows.length) return null;
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const r of rows) zip.file(r.outName, r.outBytes!);
  return zip.generateAsync({ type: 'blob' });
}

/** Downloads the ZIP. Throws when it cannot be made: the caller tells the visitor. */
export async function downloadZip(results: readonly (Saveable | undefined)[], name = 'scalir-optimised.zip'): Promise<void> {
  const blob = await zipBlob(results);
  if (blob) saveBlob(blob, name);
}

/**
 * Writes one file into a folder without ever replacing one that is already there: a taken name
 * gets -2, -3 and so on. Returns the name it was saved under.
 */
export async function writeNewFile(dir: DirHandle, name: string, data: BlobPart): Promise<string> {
  const taken = async (n: string) => {
    try { await dir.getFileHandle(n); return true; } catch (e) {
      if ((e as { name?: string })?.name === 'NotFoundError') return false;
      throw e; // anything else (a name the system refuses, no permission) is a real failure
    }
  };
  const use = await freeName(name, taken);
  const fh = await dir.getFileHandle(use, { create: true });
  const out = await fh.createWritable();
  await out.write(data);
  await out.close();
  return use;
}

/**
 * Writes every output into a folder the visitor picks. Returns how many files were saved, or null
 * when they cancel; throws when a file cannot be written.
 */
export async function saveToFolder(results: readonly (Saveable | undefined)[]): Promise<number | null> {
  const w = window as PickerWindow;
  if (!w.showDirectoryPicker) return null;
  let dir: DirHandle;
  try { dir = await w.showDirectoryPicker({ mode: 'readwrite' }); } catch { return null; } // cancelled
  const rows = outputs(results);
  for (const r of rows) {
    await writeNewFile(dir, r.outName, r.outBytes as BlobPart);
  }
  return rows.length;
}
