// The root Dockerfiles exist so self-hosters can build from the repository root. They must stay the
// same images as the ones here, only with the paths written from the root.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const steps = (s: string) => s.split('\n').filter((l) => l.trim() && !l.startsWith('#')).join('\n');

test.each(['Dockerfile', 'Dockerfile.landing'])('the root %s builds the same image', (name) => {
  const fromRoot = steps(read(`../../../${name}`))
    .replace('COPY apps/image-optimiser/ ./', 'COPY . .')
    .replaceAll('COPY apps/image-optimiser/', 'COPY ');
  expect(fromRoot).toBe(steps(read(`../${name}`)));
});
