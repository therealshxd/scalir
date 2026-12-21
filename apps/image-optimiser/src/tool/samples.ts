// Bundled, licensed sample photos (see samples/LICENCES.md). Served from `${base}samples/`.
export const SAMPLES: readonly { file: string; name: string }[] = [
  { file: 'lake-autumn.jpg', name: 'lake-autumn.jpg' },
  { file: 'konigssee.jpg', name: 'konigssee.jpg' },
  { file: 'product-cutout.png', name: 'product-cutout.png' },
  { file: 'portrait.heic', name: 'portrait.heic' },
];

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
};

function mimeFor(name: string): string {
  return MIME[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';
}

export async function loadSamples(base: string, fetchFn: typeof fetch = fetch): Promise<File[]> {
  return Promise.all(
    SAMPLES.map(async ({ file, name }) => {
      const res = await fetchFn(`${base}samples/${file}`);
      if (!res.ok) throw new Error(`Could not load the sample photo ${name}.`);
      const blob = await res.blob();
      return new File([blob], name, { type: mimeFor(name) });
    }),
  );
}
