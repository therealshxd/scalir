// `pnpm migrate:create <name>`: runs Payload's migrate:create (its
// prompts work as normal), then fixes the new migration file for two known
// problems in Payload's generator (docs/LESSONS.md → Migrations):
//
// 1. Multi-line text defaults come out with every inner line indented, so the
//    database stores "line\n  line". They become E'...\n...' strings.
// 2. In `down`, DROP CONSTRAINT / DROP INDEX on tables a CASCADE has already
//    removed fail. They get IF EXISTS.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve('src/migrations')
const before = new Set(fs.readdirSync(dir))

const result = spawnSync(
  'pnpm',
  [
    'exec',
    'cross-env',
    'NODE_OPTIONS=--no-deprecation',
    'payload',
    'migrate:create',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
)
if (result.status !== 0) process.exit(result.status ?? 1)

const created = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.ts') && f !== 'index.ts' && !before.has(f))
for (const file of created) {
  const p = path.join(dir, file)
  let s = fs.readFileSync(p, 'utf8')
  let fixedDefaults = 0
  s = s.replace(/DEFAULT '((?:[^']|'')*)'/g, (match, body) => {
    if (!body.includes('\n')) return match
    fixedDefaults++
    const [first, ...rest] = body.split('\n')
    const value = [first, ...rest.map((l) => l.replace(/^ {2}/, ''))].join('\\\\n')
    return `DEFAULT E'${value}'`
  })
  const drops = (s.match(/DROP (CONSTRAINT|INDEX) "/g) || []).length
  s = s.replace(/DROP CONSTRAINT "/g, 'DROP CONSTRAINT IF EXISTS "')
  s = s.replace(/DROP INDEX "/g, 'DROP INDEX IF EXISTS "')
  fs.writeFileSync(p, s)
  console.log(
    `scripts/migrate-create: ${file}: ${fixedDefaults} multi-line default(s) fixed, ${drops} drop(s) made IF EXISTS`,
  )
}
