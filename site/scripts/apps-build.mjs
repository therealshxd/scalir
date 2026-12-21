// Puts each app's embed bundle in public/apps/<id>/, where the site serves it (git-ignored).
//
//   node scripts/apps-build.mjs
//     builds apps/<id> (`npm ci` when it has no node_modules, then `npm run build:embed`) and copies
//     dist-embed/ over. Skipped when the copy is newer than every source file.
//   EMBED_DIST=<path> node scripts/apps-build.mjs
//     copies an embed that is already built (the Docker build's earlier stage) instead of building.
//     Skipped when the copy has the same embed.js. With several apps, <path> holds one folder per app
//     id; with the one app today, <path> is the dist-embed folder itself.
//
// Run before `pnpm dev` and `pnpm build` (the pre scripts in package.json), so it must be quick when
// there is nothing to do. Exit 1 only when an app cannot be had at all.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const siteDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const apps = [{ id: 'image-optimiser', source: path.resolve(siteDir, '../apps/image-optimiser') }]

const STAMP = '.apps-build-stamp'

const fail = (message) => {
  console.error(`apps-build: ${message}`)
  process.exit(1)
}

const hashOf = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex')

/** The newest modification time under a folder or file, skipping what a build writes */
const newest = (target, skip = new Set(['node_modules', 'dist', 'dist-app', 'dist-embed', 'dist-e2e', 'src-tauri'])) => {
  if (!fs.existsSync(target)) return 0
  const stat = fs.statSync(target)
  if (!stat.isDirectory()) return stat.mtimeMs
  let latest = stat.mtimeMs
  for (const name of fs.readdirSync(target)) {
    if (skip.has(name)) continue
    latest = Math.max(latest, newest(path.join(target, name), skip))
  }
  return latest
}

const readStamp = (dest) => {
  try {
    return fs.readFileSync(path.join(dest, STAMP), 'utf8').trim()
  } catch {
    return null
  }
}

const copyTo = (from, dest, stamp) => {
  fs.rmSync(dest, { recursive: true, force: true })
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  fs.cpSync(from, dest, { recursive: true })
  fs.writeFileSync(path.join(dest, STAMP), `${stamp}\n`)
}

const run = (command, args, cwd) => {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' })
  if (result.status !== 0) fail(`${command} ${args.join(' ')} failed in ${cwd}`)
}

const embedDist = process.env.EMBED_DIST?.trim()

for (const app of apps) {
  const dest = path.join(siteDir, 'public/apps', app.id)
  const have = fs.existsSync(path.join(dest, 'embed.js'))

  if (embedDist) {
    // One app: EMBED_DIST is its dist-embed. Several: EMBED_DIST/<id>
    const own = path.join(embedDist, app.id)
    const from = path.resolve(siteDir, fs.existsSync(own) ? own : embedDist)
    if (!fs.existsSync(path.join(from, 'embed.js'))) fail(`EMBED_DIST has no embed.js for ${app.id} (${from})`)
    const stamp = `dist:${hashOf(path.join(from, 'embed.js'))}`
    if (have && readStamp(dest) === stamp) {
      console.log(`apps-build: ${app.id} is up to date (EMBED_DIST)`)
      continue
    }
    copyTo(from, dest, stamp)
    console.log(`apps-build: ${app.id} copied from ${from}`)
    continue
  }

  if (!fs.existsSync(path.join(app.source, 'package.json'))) {
    // The site's own Docker context holds no apps/: a copy must already be there
    if (have) {
      console.log(`apps-build: ${app.id} source not found, keeping the copy in public/apps`)
      continue
    }
    fail(`${app.id} has no source at ${app.source} and no copy in public/apps. Set EMBED_DIST to a built dist-embed.`)
  }

  const stamp = `build:${Math.floor(newest(app.source))}`
  if (have && readStamp(dest) === stamp) {
    console.log(`apps-build: ${app.id} is up to date`)
    continue
  }
  if (!fs.existsSync(path.join(app.source, 'node_modules'))) run('npm', ['ci'], app.source)
  run('npm', ['run', 'build:embed'], app.source)
  const built = path.join(app.source, 'dist-embed')
  if (!fs.existsSync(path.join(built, 'embed.js'))) fail(`${app.id} built no embed.js`)
  // The stamp is taken after the build: a build writes nothing the skip list doesn't cover
  copyTo(built, dest, stamp)
  console.log(`apps-build: ${app.id} built and copied`)
}
