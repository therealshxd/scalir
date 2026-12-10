// Sets up a fresh copy of the boilerplate for a client (README → "Start a new project").
//
//   node scripts/new-project.mjs --slug acme --name "Acme Services" --domain acme.co.uk \
//     [--design lovable|figma] [--legal-name "Acme Services Limited"] [--locality Manchester] \
//     [--db-port 5441] [--email info@acme.co.uk] [--phone "0161 000 0000"]
//     [--modules careers,galleries,maps,newsletters|none] [--storage disk|s3]
//
// Fills in src/site.config.ts, the seed's contact details and package.json,
// writes .env (fresh secrets, local database port), and creates PROJECT_PLAN.md, CLAUDE.md's project
// header and docs/block-map.md from docs/templates. Safe to re-run: it only
// replaces the boilerplate's placeholder values.
import crypto from 'node:crypto'
import fs from 'node:fs'

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(' ')
    .split(/\s(?=--)/)
    .map((a) => a.replace(/^--/, '').split(/\s(.*)/s))
    .map(([k, v = '']) => [k, v.trim().replace(/^["']|["']$/g, '')]),
)
for (const key of ['slug', 'name', 'domain']) {
  if (!args[key]) {
    console.error(
      `Missing --${key}. Usage: node scripts/new-project.mjs --slug acme --name "Acme Services" --domain acme.co.uk`,
    )
    process.exit(1)
  }
}
const slug = args.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-')
const name = args.name
const domain = args.domain.replace(/^https?:\/\//, '').replace(/\/$/, '')
const legalName = args['legal-name'] || `${name} Limited`
const locality = args.locality || 'London'
const dbPort = args['db-port'] || String(5441 + Math.floor(Math.random() * 50))
const email = args.email || `info@${domain}`
const phone = args.phone || '020 0000 0000'
const dial = phone.replace(/[^\d+]/g, '').replace(/^0/, '+44')
const today = new Date().toISOString().slice(0, 10)

// --design picks the design tool: lovable (the default: a Lovable export in design/lovable/) or
// figma (a Figma file, linked from design/figma.md). The templates keep only that tool's steps.
const DESIGNS = ['lovable', 'figma']
const design = args.design || 'lovable'
if (!DESIGNS.includes(design)) {
  console.error(`Unknown design tool "${design}". Choose one of: ${DESIGNS.join(', ')}.`)
  process.exit(1)
}
/** Keeps the chosen tool's <!-- design:x --> sections of a template, without the markers */
const pickDesign = (s) =>
  s.replace(/<!-- design:(\w+) -->\r?\n([\s\S]*?)<!-- \/design -->\r?\n/g, (_, tool, body) =>
    tool === design ? body : '',
  )

const edit = (file, pairs) => {
  let s = fs.readFileSync(file, 'utf8')
  for (const [from, to] of pairs) s = s.split(from).join(to)
  fs.writeFileSync(file, s)
  console.log(`updated ${file}`)
}

// site.config.ts: the fixed details, and the email design's title and footer
edit('src/site.config.ts', [
  ["  name: 'Example Services',", `  name: ${JSON.stringify(name)},`],
  ["  legalName: 'Example Services Limited',", `  legalName: ${JSON.stringify(legalName)},`],
  ["  domain: 'example.co.uk',", `  domain: ${JSON.stringify(domain)},`],
  [
    "  stagingDomain: 'example-staging.shad.digital',",
    `  stagingDomain: ${JSON.stringify(`${slug}-staging.shad.digital`)},`,
  ],
  ["  locality: 'London',", `  locality: ${JSON.stringify(locality)},`],
  ["    title: 'Example Services',", `    title: ${JSON.stringify(name)},`],
  [
    "    footerText: '© {year} Example Services Limited. All rights reserved.',",
    `    footerText: ${JSON.stringify(`© {year} ${legalName}. All rights reserved.`)},`,
  ],
])

// The seed's main contact card (Site settings → Company), used on the coming soon page too
edit('src/endpoints/seed/index.ts', [
  ["  phoneDisplay: '020 0000 0000',", `  phoneDisplay: ${JSON.stringify(phone)},`],
  ["  phoneDial: '+442000000000',", `  phoneDial: ${JSON.stringify(dial)},`],
  ["  email: 'hello@example.co.uk',", `  email: ${JSON.stringify(email)},`],
])

// Optional core modules and upload storage (core/README.md → Optional modules, Storage):
// --modules careers,galleries,maps,newsletters (or none) and --storage disk|s3, before the first migration
const MODULES = ['careers', 'galleries', 'maps', 'newsletters']
if (args.modules !== undefined) {
  const chosen = args.modules === 'none' ? [] : args.modules.split(',').map((m) => m.trim())
  const unknown = chosen.filter((m) => !MODULES.includes(m))
  if (unknown.length) {
    console.error(`Unknown module "${unknown[0]}". Choose from: ${MODULES.join(', ')} (or none).`)
    process.exit(1)
  }
  const config = fs.readFileSync('src/site.config.ts', 'utf8')
  fs.writeFileSync(
    'src/site.config.ts',
    config.replace(
      /^  modules: \[.*\],$/m,
      `  modules: [${chosen.map((m) => `'${m}'`).join(', ')}],`,
    ),
  )
  console.log(`modules: ${chosen.join(', ') || 'none'}`)
}
if (args.storage !== undefined) {
  if (!['disk', 's3'].includes(args.storage)) {
    console.error(`Unknown storage "${args.storage}". Choose disk or s3.`)
    process.exit(1)
  }
  const config = fs.readFileSync('src/site.config.ts', 'utf8')
  fs.writeFileSync(
    'src/site.config.ts',
    config.replace(/^  storage: '.*',$/m, `  storage: '${args.storage}',`),
  )
  console.log(
    `storage: ${args.storage}${args.storage === 's3' ? ' (set the S3_* variables in .env)' : ''}`,
  )
}

// package.json
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
pkg.name = slug
pkg.description = `${name} website: Payload CMS + Next.js (from shad-digital-service-boilerplate)`
fs.writeFileSync('package.json', `${JSON.stringify(pkg, null, 2)}\n`)
console.log('updated package.json')

// .env (never committed)
if (!fs.existsSync('.env')) {
  const secret = () => crypto.randomBytes(32).toString('hex')
  const env = fs
    .readFileSync('.env.example', 'utf8')
    .replace(
      /^DATABASE_URI=.*$/m,
      `DATABASE_URI=postgres://app:app@127.0.0.1:${dbPort}/app_content`,
    )
    .replace(/^PAYLOAD_SECRET=.*$/m, `PAYLOAD_SECRET=${secret()}`)
    .replace(/^PREVIEW_SECRET=.*$/m, `PREVIEW_SECRET=${secret()}`)
    .replace(/^CRON_SECRET=.*$/m, `CRON_SECRET=${secret()}`)
  fs.writeFileSync('.env', `${env}\n# Local Postgres port for docker compose\nDB_PORT=${dbPort}\n`)
  console.log(`wrote .env (local database on port ${dbPort})`)
} else {
  console.log('.env already exists: left as it is')
}

// Project documents from the templates
const fill = (s) =>
  pickDesign(s)
    .replaceAll('{{NAME}}', name)
    .replaceAll('{{SLUG}}', slug)
    .replaceAll('{{DOMAIN}}', domain)
    .replaceAll('{{DESIGN}}', design)
    .replaceAll('{{DATE}}', today)
for (const [from, to] of [
  ['docs/templates/PROJECT_PLAN.md', 'PROJECT_PLAN.md'],
  ['docs/templates/block-map.md', 'docs/block-map.md'],
]) {
  if (fs.existsSync(to)) console.log(`${to} already exists: left as it is`)
  else {
    fs.writeFileSync(to, fill(fs.readFileSync(from, 'utf8')))
    console.log(`created ${to}`)
  }
}
const claude = fs.readFileSync('CLAUDE.md', 'utf8')
// The first run keeps one tool's lines and drops the markers; a later run can't switch tools
const setUpFor = claude.includes('<!-- design:')
  ? null
  : claude.includes('docs/figma-brief.md')
    ? 'figma'
    : 'lovable'
if (setUpFor && setUpFor !== design) {
  console.warn(
    `CLAUDE.md and the plan were set up for ${setUpFor} on the first run: --design ${design} changes nothing now. Edit their design lines by hand.`,
  )
}
fs.writeFileSync('CLAUDE.md', pickDesign(claude))
edit('CLAUDE.md', [
  ['{{NAME}}', name],
  ['{{DESIGN}}', design],
  ['{{SLUG}}', slug],
  ['{{DOMAIN}}', domain],
])

console.log(`
Next:
  docker compose -p ${slug} up -d
  pnpm install
  pnpm migrate:create initial
  NODE_ENV=production pnpm payload migrate
  NODE_ENV=production ALLOW_SEED=true pnpm seed
  pnpm dev
Then follow PROJECT_PLAN.md from Phase 0.`)
