// Organise pages without a browser or a PDF: every edit is a function from one list of page
// references to the next, so the rules (selection moves, cuts, names, labels) are checked here.
import { describe, it, expect } from 'vitest';
import {
  baseName, cardLabel, cleanName, clearCuts, cutsAfter, cutsEvery, cutsPerFile, defaultName, deleteSelected, imageName,
  moveBefore, moveMessage, moveSelected, moveToEdge, moveToPosition, partName, partsOf, rotateSelected, setCut, signature,
  type PageItem,
} from '../src/tool/pagesModel';

const doc = (spec: [number, number][]): PageItem[] => spec.map(([file, page], i) => ({ key: i + 1, file, page, rotate: 0, cut: false }));
const keys = (items: readonly PageItem[]) => items.map((it) => it.key);
const sel = (...k: number[]) => new Set(k);
const six = () => doc([[1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]]);

describe('rotating and deleting', () => {
  it('turns only the selected pages, a quarter at a time, and wraps round', () => {
    let d = rotateSelected(six(), sel(2, 3), 90);
    expect(d.map((x) => x.rotate)).toEqual([0, 90, 90, 0, 0, 0]);
    d = rotateSelected(d, sel(2), -90);
    d = rotateSelected(d, sel(3), 270);
    expect(d.map((x) => x.rotate)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(rotateSelected(six(), sel(1), -90)[0].rotate).toBe(270);
  });

  it('deletes the selected pages and leaves the rest in order', () => {
    expect(keys(deleteSelected(six(), sel(2, 5)))).toEqual([1, 3, 4, 6]);
    expect(deleteSelected(six(), sel(1, 2, 3, 4, 5, 6))).toEqual([]);
  });

  it('moves a cut on a deleted page to the next page that is left', () => {
    const d = setCut(six(), 3, true);
    const next = deleteSelected(d, sel(3));
    expect(next.map((x) => x.cut)).toEqual([false, false, true, false, false]);
    expect(partsOf(next).map((p) => p.items.length)).toEqual([2, 3]);
  });
});

describe('moving', () => {
  it('moves the selection one place later or earlier, passing one page per step', () => {
    expect(keys(moveSelected(six(), sel(2), 1))).toEqual([1, 3, 2, 4, 5, 6]);
    expect(keys(moveSelected(six(), sel(2, 3), 1))).toEqual([1, 4, 2, 3, 5, 6]);
    expect(keys(moveSelected(six(), sel(5), -2))).toEqual([1, 2, 5, 3, 4, 6]);
  });

  it('keeps pages that have reached the end where they are', () => {
    expect(keys(moveSelected(six(), sel(6), 1))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(keys(moveSelected(six(), sel(5, 6), 3))).toEqual([1, 2, 3, 4, 5, 6]);
    expect(keys(moveSelected(six(), sel(1), -1))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('moves a whole row by moving as many places as the row has columns', () => {
    expect(keys(moveSelected(six(), sel(1), 3))).toEqual([2, 3, 4, 1, 5, 6]);
  });

  it('moves the selection, in its own order, to the start or the end', () => {
    expect(keys(moveToEdge(six(), sel(5, 2), 'start'))).toEqual([2, 5, 1, 3, 4, 6]);
    expect(keys(moveToEdge(six(), sel(5, 2), 'end'))).toEqual([1, 3, 4, 6, 2, 5]);
  });

  it('moves the selection so its first page becomes the page asked for', () => {
    expect(keys(moveToPosition(six(), sel(6), 1))).toEqual([6, 1, 2, 3, 4, 5]);
    expect(keys(moveToPosition(six(), sel(1, 2), 4))).toEqual([3, 4, 5, 1, 2, 6]);
    expect(keys(moveToPosition(six(), sel(1), 99))).toEqual([2, 3, 4, 5, 6, 1]);
    expect(keys(moveToPosition(six(), sel(6), 0))).toEqual([6, 1, 2, 3, 4, 5]);
  });

  it('drops the selection before a page, or at the end', () => {
    expect(keys(moveBefore(six(), sel(5, 6), 2))).toEqual([1, 5, 6, 2, 3, 4]);
    expect(keys(moveBefore(six(), sel(1), null))).toEqual([2, 3, 4, 5, 6, 1]);
    expect(keys(moveBefore(six(), sel(2), 99))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('never loses or repeats a page', () => {
    let d: readonly PageItem[] = six();
    for (const by of [1, -3, 2, 5, -1]) d = moveSelected(d, sel(2, 4), by);
    expect(keys(d).sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('cuts and parts', () => {
  it('is one part with no cuts', () => {
    expect(partsOf(six()).map((p) => [p.first, p.last])).toEqual([[1, 6]]);
    expect(partsOf([])).toEqual([]);
  });

  it('cuts every n pages', () => {
    expect(partsOf(cutsEvery(six(), 4)).map((p) => [p.first, p.last])).toEqual([[1, 4], [5, 6]]);
    expect(partsOf(cutsEvery(six(), 1)).length).toBe(6);
    expect(partsOf(cutsEvery(six(), 0)).length).toBe(6);
  });

  it('cuts where the next page comes from another file', () => {
    expect(partsOf(cutsPerFile(six())).map((p) => [p.first, p.last])).toEqual([[1, 3], [4, 6]]);
    // After a reorder that interleaves the files, there is a part for each run.
    const mixed = moveSelected(six(), sel(4), -2);
    expect(partsOf(cutsPerFile(mixed)).length).toBe(4);
  });

  it('cuts after the pages named, ignoring ones that are not a place to cut', () => {
    expect(partsOf(cutsAfter(six(), [2, 5])).map((p) => [p.first, p.last])).toEqual([[1, 2], [3, 5], [6, 6]]);
    expect(partsOf(cutsAfter(six(), [0, 6, 99, 2.5])).length).toBe(1);
  });

  it('a cut travels with its page and can be taken away', () => {
    let d = setCut(six(), 4, true);
    d = moveSelected(d, sel(4), -1);
    expect(partsOf(d).map((p) => p.first)).toEqual([1, 3]);
    expect(partsOf(clearCuts(d)).length).toBe(1);
  });

  it('never cuts before the first page', () => {
    expect(cutsEvery(six(), 3)[0].cut).toBe(false);
  });
});

describe('words', () => {
  const file = { id: 1, name: 'report.pdf' };
  const item: PageItem = { key: 7, file: 1, page: 6, rotate: 90, cut: true };

  it('labels a card with only the parts that apply', () => {
    expect(cardLabel({ ...item, rotate: 0, cut: false, page: 2 }, 3, 42, file, { selected: false, showSource: false })).toBe('Page 3 of 42.');
    expect(cardLabel(item, 3, 42, file, { selected: true, showSource: true, partNo: 2 })).toBe(
      'Page 3 of 42. From report.pdf, page 7. Turned 90 degrees. Selected. Part 2 starts here.');
    // Moved from its own place: says where it came from even with one file.
    expect(cardLabel({ ...item, rotate: 0, cut: false }, 1, 42, file, { selected: false, showSource: false })).toBe('Page 1 of 42. From report.pdf, page 7.');
  });

  it('announces a move in the words the design gives', () => {
    const d = moveSelected(six(), sel(5), -4);
    expect(moveMessage(d, sel(5))).toBe('Page moved to position 1 of 6.');
    const e = moveToEdge(six(), sel(4, 5, 6), 'start');
    expect(moveMessage(e, sel(4, 5, 6))).toBe('3 pages moved. They are now pages 1 to 3.');
    expect(moveMessage(six(), sel())).toBe('');
  });

  it('names the files Download makes', () => {
    expect(defaultName(['a.pdf', 'b.pdf'])).toBe('merged');
    expect(defaultName(['Annual report.PDF'])).toBe('Annual report-edited');
    expect(defaultName([])).toBe('pages');
    expect(partName('merged', 2)).toBe('merged-part-2.pdf');
    expect(imageName('merged', 3, 42, 'jpg')).toBe('merged-page-003.jpg');
    expect(imageName('merged', 3, 1200, 'webp')).toBe('merged-page-0003.webp');
    expect(baseName('x.pdf')).toBe('x');
  });

  it('makes a typed name safe to save under', () => {
    expect(cleanName('  my: file/name?.pdf ')).toBe('my- file-name-');
    expect(cleanName('...hidden')).toBe('hidden');
    expect(cleanName('   ')).toBe('');
    expect(cleanName('a'.repeat(300)).length).toBe(120);
  });

  it('tells two documents apart by their pages, turns and cuts, so undo to the start is clean', () => {
    const a = six();
    expect(signature(a)).toBe(signature(six()));
    expect(signature(rotateSelected(a, sel(1), 90))).not.toBe(signature(a));
    expect(signature(moveSelected(a, sel(1), 1))).not.toBe(signature(a));
    expect(signature(setCut(a, 2, true))).not.toBe(signature(a));
  });
});
