#!/usr/bin/env node
// Fails when a file owned by the Shad Digital core has been edited in this site instead of in
// shad-digital-boilerplates/core/ (the list and hashes are in .core-manifest.json, written by
// `node scripts/core.mjs sync` in that repo), or when the site's package.json lacks a package the
// core's own scripts need. Run by `pnpm core:check` and the unit tests.
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const manifestFile = path.resolve('.core-manifest.json')
if (!fs.existsSync(manifestFile)) {
  console.error('No .core-manifest.json: this site has no synced core.')
  process.exit(1)
}

const { version, files } = JSON.parse(fs.readFileSync(manifestFile, 'utf8'))
const problems = Object.entries(files).flatMap(([file, sum]) => {
  if (!fs.existsSync(file)) return [`missing  ${file}`]
  const actual = createHash('sha256').update(fs.readFileSync(file)).digest('hex')
  return actual === sum ? [] : [`edited   ${file}`]
})

// Packages core files import that a site wouldn't otherwise have: SMTP email, S3 storage,
// two-factor's codes and QR codes, phone number checks, the QA scripts' browser and accessibility
// checker. Any version
// range will do; add one here when a core file needs it (Payload's at the site's Payload version).
const REQUIRED = [
  '@payloadcms/email-nodemailer',
  '@payloadcms/storage-s3',
  'libphonenumber-js',
  'otpauth',
  'qrcode',
]
const REQUIRED_DEV = ['@playwright/test', '@types/qrcode', 'axe-core']
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
const deps = { ...pkg.dependencies, ...pkg.devDependencies }
for (const name of REQUIRED) {
  if (!deps[name]) problems.push(`package  ${name} (pnpm add ${name})`)
}
for (const name of REQUIRED_DEV) {
  if (!deps[name]) problems.push(`package  ${name} (pnpm add -D ${name})`)
}

if (problems.length) {
  console.error(`This site doesn't match core ${version}:`)
  for (const p of problems) console.error(`  ${p}`)
  console.error(
    'Edited or missing files: make the change in shad-digital-boilerplates/core/ and run `node scripts/core.mjs sync`. Missing packages: add them as dev dependencies.',
  )
  process.exit(1)
}
console.log(`Core ${version}: ${Object.keys(files).length} files unchanged.`)
