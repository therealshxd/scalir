#!/usr/bin/env node
// Writes public/third-party-licences.txt: the licence of every package the app ships (the
// production dependencies, found through npm), then the libraries compiled into PDFium. Run it
// after changing dependencies: `npm run licences`. A unit test fails while the file is out of date.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT = join(root, 'public', 'third-party-licences.txt');

// Compiled into @embedpdf/pdfium's pdfium.wasm with PDFium itself, whose own licence ships with
// that package (LICENSE.pdfium). Their full texts are at the links.
const PDFIUM_PARTS = [
  ['FreeType', 'FreeType License (FTL)', 'Portions of this software are copyright © The FreeType Project (www.freetype.org). All rights reserved.', 'https://gitlab.freedesktop.org/freetype/freetype/-/blob/master/docs/FTL.TXT'],
  ['OpenJPEG', 'BSD 2-Clause', 'Copyright (c) 2002-2014, Universite catholique de Louvain (UCL), Belgium; and the OpenJPEG contributors.', 'https://github.com/uclouvain/openjpeg/blob/master/LICENSE'],
  ['Anti-Grain Geometry 2.3', 'AGG licence (permissive)', 'Copyright (C) 2002-2005 Maxim Shemanarev (http://www.antigrain.com).', 'https://pdfium.googlesource.com/pdfium/+/refs/heads/main/third_party/agg23/'],
  ['Little CMS', 'MIT', 'Copyright (c) 1998-2023 Marti Maria Saguer.', 'https://github.com/mm2/Little-CMS/blob/master/LICENSE'],
  ['libjpeg-turbo', 'IJG and BSD 3-Clause', 'This software is based in part on the work of the Independent JPEG Group.', 'https://github.com/libjpeg-turbo/libjpeg-turbo/blob/main/LICENSE.md'],
  ['libpng', 'PNG Reference Library License v2', 'Copyright (c) 1995-2024 The PNG Reference Library Authors.', 'http://www.libpng.org/pub/png/src/libpng-LICENSE.txt'],
  ['zlib', 'zlib License', 'Copyright (C) 1995-2024 Jean-loup Gailly and Mark Adler.', 'https://zlib.net/zlib_license.html'],
];

function packages() {
  const out = execFileSync('npm', ['ls', '--omit=dev', '--all', '--parseable'], { cwd: root, encoding: 'utf8' });
  const seen = new Map();
  for (const dir of out.split('\n').slice(1).filter(Boolean)) {
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    const key = `${pkg.name}@${pkg.version}`;
    if (seen.has(key)) continue;
    const files = readdirSync(dir).filter((f) => /^(licen[cs]e|copying|notice)/i.test(f)).sort();
    seen.set(key, { name: pkg.name, version: pkg.version, licence: pkg.license ?? 'see text', files: files.map((f) => [f, readFileSync(join(dir, f), 'utf8').trim()]) });
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function build() {
  const rule = '='.repeat(72);
  let s = 'Scalir is MIT licensed: https://github.com/therealshxd/scalir/blob/main/LICENSE\n'
    + 'It ships the open source software below, under their own licences.\n\n';
  for (const p of packages()) {
    s += `${rule}\n${p.name} ${p.version} (${p.licence})\n${rule}\n\n`;
    s += p.files.length ? p.files.map(([f, t]) => (p.files.length > 1 ? `--- ${f} ---\n` : '') + t).join('\n\n') : `Licence: ${p.licence}`;
    s += '\n\n';
  }
  s += `${rule}\nCompiled into PDFium (in @embedpdf/pdfium)\n${rule}\n\n`;
  for (const [name, licence, notice, url] of PDFIUM_PARTS) s += `${name} (${licence})\n${notice}\n${url}\n\n`;
  return s;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUT, build());
  console.log(`Wrote ${OUT}`);
}

