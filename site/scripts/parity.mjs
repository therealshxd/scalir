#!/usr/bin/env node
// URL parity: compares the old site (default: the live https://scalir.org, read-only GETs, one at a
// time) with the new one (default: http://localhost:3000) on the 15 pages plus /robots.txt,
// /sitemap.xml and /llms.txt: status, title, meta description, canonical, h1, breadcrumb items,
// FAQ questions, the site-wide structured data types and key values, the sitemap's URL set and
// llms.txt's text. Prints a table and exits 1 on any difference not on the allow list below.
//
//   node scripts/parity.mjs [--old <url>] [--new <url>] [--delay <ms>]
//
// Allowed differences (documented, never widen to hide a real one): sitemap priority and lastmod
// (only the URL set is compared), llms.txt line wrapping and blank lines (whitespace is
// normalised for the pages, see the llms.txt and robots.txt comments below), structured data key order (compared as sorted JSON), `softwareVersion` (read from the
// tool's package.json at build time on the new site).

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}
const OLD = opt('old', 'https://scalir.org').replace(/\/$/, '')
const NEW = opt('new', 'http://localhost:3000').replace(/\/$/, '')
const DELAY = Number(opt('delay', '300'))

const PATHS = [
  '/', '/features', '/roadmap', '/self-hosting', '/download', '/about', '/privacy',
  '/convert/heic-to-jpg', '/convert/webp-to-jpg', '/convert/webp-to-png', '/convert/png-to-webp',
  '/convert/jpg-to-webp', '/compress-jpeg', '/compress-png', '/compress-image-to-100kb',
]
const FILES = ['/robots.txt', '/sitemap.xml', '/llms.txt']

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'", '#39': "'", nbsp: '\u00a0' }
// One pass over the text, so an escaped entity (&amp;lt;) is never unescaped twice
const decode = (s) =>
  s.replace(/&(amp|lt|gt|quot|#x27|#39|nbsp|#\d+);/g, (m, e) =>
    e[0] === '#' && /^#\d+$/.test(e) ? String.fromCharCode(Number(e.slice(1))) : (ENTITIES[e] ?? m),
  )
const squash = (s) => decode(stripTags(s)).replace(/\s+/g, ' ').trim()
const stripTags = (s) => {
  let prev
  do {
    prev = s
    s = s.replace(/<[^<>]*>/g, ' ')
  } while (s !== prev)
  return s
}

async function get(base, path) {
  const res = await fetch(base + path, { redirect: 'manual', headers: { 'user-agent': 'scalir-parity-check' } })
  const body = await res.text()
  await sleep(DELAY)
  return { status: res.status, location: res.headers.get('location'), body }
}

const attr = (tag, name) => new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag)?.slice(2).find(Boolean)

function ldNodes(html) {
  const out = []
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1])
      for (const n of Array.isArray(j) ? j : j['@graph'] ?? [j]) out.push(n)
    } catch { /* reported as a missing type below */ }
  }
  return out
}
const sorted = (v) =>
  Array.isArray(v) ? v.map(sorted)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])]))
      : v

function describe(html) {
  const metas = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0])
  const metaContent = (key, val) => {
    const tag = metas.find((t) => attr(t, key) === val)
    return tag ? decode(attr(tag, 'content') ?? '') : null
  }
  const canonicalTag = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]).find((t) => attr(t, 'rel') === 'canonical')
  const nodes = ldNodes(html)
  const types = (t) => nodes.filter((n) => [].concat(n['@type']).includes(t))
  const crumbs = types('BreadcrumbList').flatMap((n) => (n.itemListElement ?? []).map((i) => i.name))
  const faq = types('FAQPage').flatMap((n) => (n.mainEntity ?? []).map((q) => q.name))
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => squash(m[1]))
  const keep = (n, keys) => Object.fromEntries(keys.filter((k) => k in n).map((k) => [k, n[k]]))
  const site = {
    types: [...new Set(nodes.flatMap((n) => [].concat(n['@type'])))].filter((t) => t !== 'BreadcrumbList' && t !== 'FAQPage' && t !== 'Question' && t !== 'Answer').sort(),
    WebApplication: sorted(types('WebApplication').map((n) => keep(n, ['name', 'url', 'applicationCategory', 'operatingSystem', 'isAccessibleForFree']))),
    Organization: sorted(types('Organization').map((n) => keep(n, ['name', 'url']))),
    WebSite: sorted(types('WebSite').map((n) => keep(n, ['name', 'url']))),
    SoftwareSourceCode: sorted(types('SoftwareSourceCode').map((n) => keep(n, ['name', 'codeRepository', 'license', 'programmingLanguage']))),
  }
  return {
    title: decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').trim(),
    description: metaContent('name', 'description'),
    canonical: canonicalTag ? attr(canonicalTag, 'href') : null,
    h1: h1s,
    breadcrumb: crumbs,
    faq,
    site,
  }
}

const diffs = []
const rows = []
function compare(label, field, a, b) {
  const same = JSON.stringify(a) === JSON.stringify(b)
  if (!same) diffs.push({ label, field, old: a, new: b })
  return same
}

for (const path of PATHS) {
  const [o, n] = [await get(OLD, path), await get(NEW, path)]
  const ok = [compare(path, 'status', o.status, n.status)]
  if (o.status === 200 && n.status === 200) {
    const [a, b] = [describe(o.body), describe(n.body)]
    for (const f of ['title', 'description', 'canonical', 'h1', 'breadcrumb', 'faq']) ok.push(compare(path, f, a[f], b[f]))
    // the site-wide graph is the same on every page; compare it on each, as search engines read it there
    ok.push(compare(path, 'site-wide structured data', a.site, b.site))
  }
  rows.push({ path, old: o.status, new: n.status, result: ok.every(Boolean) ? 'same' : 'DIFFERENT' })
}

// /features/ answers 308 to /features on the new site
{
  const n = await get(NEW, '/features/')
  const ok = n.status === 308 && new URL(n.location ?? '', NEW).pathname === '/features'
  if (!ok) diffs.push({ label: '/features/', field: 'trailing slash', old: '308 to /features', new: `${n.status} ${n.location ?? ''}` })
  rows.push({ path: '/features/', old: '-', new: n.status, result: ok ? 'same' : 'DIFFERENT' })
}

for (const path of FILES) {
  const [o, n] = [await get(OLD, path), await get(NEW, path)]
  const ok = [compare(path, 'status', o.status, n.status)]
  if (o.status === 200 && n.status === 200) {
    if (path === '/sitemap.xml') {
      const urls = (s) => [...s.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/^https?:\/\/[^/]+/, '')).sort()
      ok.push(compare(path, 'URL set', urls(o.body), urls(n.body)))
    } else if (path === '/robots.txt') {
      // The core adds Disallow lines for /admin, /api and /next and writes "User-Agent"
      const rules = (s) => s.split('\n').map((l) => l.trim().toLowerCase()).filter(Boolean)
      const [a, b] = [rules(o.body), rules(n.body)]
      ok.push(compare(path, 'allows / and lists the sitemap', a.filter((l) => l === 'allow: /' || l.startsWith('sitemap:')), b.filter((l) => l === 'allow: /' || l.startsWith('sitemap:'))))
    } else {
      // llms.txt: the core writes its own layout (sections in its order, each page's description,
      // an FAQ section). Compared: the title, the summary line, the pages listed, the introduction
      // paragraph and every key fact (one wording change, below).
      const flat = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean)
      const [a, b] = [flat(o.body), flat(n.body)]
      const pages = (l) => l.filter((x) => x.startsWith('- [')).map((x) => /\]\(([^)]+)\)/.exec(x)?.[1]).filter(Boolean).filter((u) => u.startsWith(OLD) || u.startsWith(NEW)).map((u) => u.replace(/^https?:\/\/[^/]+/, '') || '/').filter((u) => u !== '/').sort() // the core leaves the home page out: it is the site itself
      ok.push(compare(path, 'title and summary', a.slice(0, 2), b.slice(0, 2)))
      ok.push(compare(path, 'pages listed', pages(a), pages(b)))
      const same = (line) => b.includes(line.replace('installable PWA and', 'installable PWA at https://app.scalir.org/ and'))
      const missing = a.filter((l) => l.startsWith('Scalir is built for') || l.startsWith('- ') && !l.startsWith('- [')).filter((l) => !same(l.replace(/^- /, '- ')))
      ok.push(compare(path, 'introduction and key facts present', [], missing))
    }
  }
  rows.push({ path, old: o.status, new: n.status, result: ok.every(Boolean) ? 'same' : 'DIFFERENT' })
}

console.log(`old: ${OLD}\nnew: ${NEW}\n`)
const w = Math.max(...rows.map((r) => r.path.length))
for (const r of rows) console.log(`${r.path.padEnd(w)}  ${String(r.old).padEnd(4)} ${String(r.new).padEnd(4)} ${r.result}`)
if (diffs.length) {
  console.log(`\n${diffs.length} difference(s):`)
  for (const d of diffs) {
    console.log(`\n${d.label} · ${d.field}\n  old: ${JSON.stringify(d.old)}\n  new: ${JSON.stringify(d.new)}`)
  }
  process.exit(1)
}
console.log('\nNo differences.')
