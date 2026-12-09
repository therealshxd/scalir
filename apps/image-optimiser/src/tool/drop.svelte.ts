// Files dropped anywhere on the page, for as long as the calling component is mounted (call it
// while the component initialises; the listeners go when it unmounts). Only file drags are taken;
// a drop another script already handled (defaultPrevented) is left alone. dragover repeats while
// files are over the page, so `dragging` ends shortly after it stops (dragleave alone is
// unreliable across browsers).
export function useDocumentDrop(onFiles: (files: File[]) => void): { readonly dragging: boolean } {
  let dragging = $state(false);

  $effect(() => {
    let off: ReturnType<typeof setTimeout> | undefined;
    const isFileDrag = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    const over = (e: DragEvent) => {
      if (!isFileDrag(e) || e.defaultPrevented) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      dragging = true;
      clearTimeout(off);
      off = setTimeout(() => { dragging = false; }, 150);
    };
    const drop = (e: DragEvent) => {
      if (!isFileDrag(e) || e.defaultPrevented) return;
      e.preventDefault();
      clearTimeout(off);
      dragging = false;
      onFiles(Array.from(e.dataTransfer?.files ?? []));
    };
    document.addEventListener('dragenter', over);
    document.addEventListener('dragover', over);
    document.addEventListener('drop', drop);
    return () => {
      clearTimeout(off);
      document.removeEventListener('dragenter', over);
      document.removeEventListener('dragover', over);
      document.removeEventListener('drop', drop);
    };
  });

  return { get dragging() { return dragging; } };
}
