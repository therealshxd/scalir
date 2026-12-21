import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { GOALS, NO_RESIZE, resolveStart } from '@/apps/image-optimiser/start'
import { startFrom, uniqueAnchor } from '@/blocks/AppSection/Component'

describe('resolveStart (the shell shows what the tool will start with)', () => {
  it('starts on Website with nothing set, and null counts as nothing', () => {
    const empty = resolveStart({})
    const nulls = resolveStart({ goal: null, format: null, maxDim: null, maxMB: null, qualityFloor: null })
    expect(nulls).toEqual(empty)
    expect(empty.goal).toBe('web')
    expect(empty.recipe).toBe('Up to 1920 px, under 1 MB each, saved as WebP.')
  })

  it('a convert page: JPG at full size up to 10 MB has no goal', () => {
    const s = resolveStart({ format: 'jpeg', maxDim: NO_RESIZE, maxMB: 10 })
    expect(s.goal).toBeNull()
    expect(s.outputFormat).toBe('jpeg')
    expect(s.recipe).toBe('Full size, under 10 MB each, saved as JPG.')
  })

  it('the 100 KB page applies all three settings', () => {
    const s = resolveStart({ maxMB: 0.1, maxDim: 1280, qualityFloor: 50 })
    expect(s).toMatchObject({ goal: null, maxMB: 0.1, maxDim: 1280, qualityFloor: 50 })
  })

  it('ignores invalid values and keeps the goal', () => {
    const s = resolveStart({ goal: 'email', maxMB: null, maxDim: -1, qualityFloor: 500 })
    expect(s.goal).toBe('email')
    expect(s.recipe).toBe('Up to 1600 px, under 1 MB each, saved as JPG.')
  })

  it('a format alone keeps the goal; a setting equal to the goal changes nothing', () => {
    expect(resolveStart({ goal: 'email', format: 'png' }).goal).toBe('email')
    expect(resolveStart({ goal: 'email', maxMB: 1, maxDim: 1600 }).goal).toBe('email')
  })

  it('mirrors the tool goals when its source is next to the site', () => {
    const file = path.resolve(__dirname, '../../../apps/image-optimiser/src/core/goals.ts')
    if (!fs.existsSync(file)) return
    const src = fs.readFileSync(file, 'utf8')
    for (const g of GOALS) {
      const line = src.split('\n').find((l) => l.includes(`id: '${g.id}'`))
      expect(line, g.id).toBeDefined()
      expect(line).toContain(`label: '${g.label}'`)
      expect(line).toContain(`maxDim: ${g.settings.maxDim},`)
      expect(line).toContain(`maxMB: ${g.settings.maxMB},`)
      expect(line).toContain(`outputFormat: '${g.settings.outputFormat}'`)
      expect(line).toContain(`qualityFloor: ${g.settings.qualityFloor},`)
    }
  })
})

describe('AppSection block values', () => {
  it('maps empty (null) fields to absent and Full size to 100000', () => {
    expect(
      startFrom({ goal: null, format: null, fullSize: null, fitWithin: null, maxMB: null, qualityFloor: null }),
    ).toEqual({ goal: null, format: null, maxDim: null, maxMB: null, qualityFloor: null })
    expect(startFrom({ fullSize: true, fitWithin: 800 }).maxDim).toBe(100000)
    expect(startFrom({ fitWithin: 1280 }).maxDim).toBe(1280)
  })

  it('gives a second section on a page its own anchor', () => {
    const used = new Set<string>()
    expect(uniqueAnchor('tool', used)).toBe('tool')
    expect(uniqueAnchor('tool', used)).toBe('tool-2')
    expect(uniqueAnchor(null, used)).toBe('tool-3')
    expect(uniqueAnchor('#convert', used)).toBe('convert')
  })
})
