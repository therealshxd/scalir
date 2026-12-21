import { describe, expect, it } from 'vitest'

import { siteGraph } from '@/utilities/siteGraph'

const nodes = (softwareVersion: string, base?: Parameters<typeof siteGraph>[0]['base']) =>
  (siteGraph({ softwareVersion, base }) as { '@graph': Record<string, unknown>[] })['@graph']

describe('siteGraph', () => {
  it('adds the WebApplication and SoftwareSourceCode with the version it is given', () => {
    const graph = nodes('9.9.9')
    const app = graph.find((n) => n['@type'] === 'WebApplication')!
    expect(app).toMatchObject({
      name: 'Scalir',
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any (web browser), Windows, Linux',
      softwareVersion: '9.9.9',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      license: 'https://opensource.org/licenses/MIT',
    })
    expect(graph.find((n) => n['@type'] === 'SoftwareSourceCode')).toMatchObject({
      codeRepository: 'https://github.com/therealshxd/scalir',
      programmingLanguage: ['TypeScript', 'Svelte', 'Rust'],
    })
  })

  it('goes after the core Organization and WebSite in one graph', () => {
    const base = {
      '@context': 'https://schema.org',
      '@graph': [{ '@type': 'Organization' }, { '@type': 'WebSite' }],
    }
    expect(nodes('1.0.0', base).map((n) => n['@type'])).toEqual([
      'Organization',
      'WebSite',
      'WebApplication',
      'SoftwareSourceCode',
    ])
  })

  it('still works when the organisation card is switched off', () => {
    expect(nodes('1.0.0', null).map((n) => n['@type'])).toEqual([
      'WebApplication',
      'SoftwareSourceCode',
    ])
  })
})
