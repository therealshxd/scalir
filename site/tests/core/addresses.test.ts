// @vitest-environment node
import { describe, expect, it } from 'vitest'

import {
  checkAddressLine,
  checkPostcode,
  checkTown,
  countryFrom,
  isAddressLineField,
  looksLikePhone,
  isPostcodeField,
  isTownField,
} from '@/core/addresses/rules'
import { checkPhone } from '@/core/addresses/phone'
import { readFormFields } from '@/core/forms/fields'
import { mapSectionPlace } from '@/core/maps/block'
import { placeOf } from '@/core/maps/place'
import { toAddress } from '@/core/maps/places'
import { isModuleOn, moduleDefaults } from '@/core/modules'
import type { Form } from '@/payload-types'

describe('phone numbers', () => {
  it('takes UK numbers written either way and saves them with the country code', () => {
    expect(checkPhone('07700 900123', 'GB')).toBe('+447700900123')
    expect(checkPhone('+44 (0)7700-900123', 'GB')).toBe('+447700900123')
    expect(checkPhone('020 7946 0018', 'GB')).toBe('+442079460018')
  })

  it("reads a local number for the form's country, and keeps a foreign code as typed", () => {
    expect(checkPhone('01 234 5678', 'IE')).toBe('+35312345678')
    expect(checkPhone('087 123 4567', 'IE')).toBe('+353871234567')
    expect(checkPhone('+33 6 12 34 56 78', 'GB')).toBe('+33612345678')
  })

  it('keeps a UK number written the national way as a UK number on a form from abroad', () => {
    expect(checkPhone('07912 345678', 'IE')).toBe('+447912345678')
    expect(checkPhone('020 7946 0018', 'DE')).toBe('+442079460018')
    // A German landline stays German, though 030… is a UK number too
    expect(checkPhone('030 1234 5678', 'DE')).toBe('+493012345678')
  })

  it('takes a bracketed area code', () => {
    expect(looksLikePhone('(020) 7946 0018')).toBe(true)
    expect(checkPhone('(020) 7946 0018', 'GB')).toBe('+442079460018')
  })

  it('refuses numbers that are too short, too long or not numbers', () => {
    for (const bad of ['0770', '07700 900123 4567 89', 'call me', '', '07700 9001x3']) {
      expect(checkPhone(bad, 'GB')).toBeNull()
    }
  })
})

describe('postcodes', () => {
  it('tidies UK postcodes and refuses the wrong shape', () => {
    expect(checkPostcode('sw1a1aa', 'GB')).toBe('SW1A 1AA')
    expect(checkPostcode(' bn1  1aa ', 'GB')).toBe('BN1 1AA')
    expect(checkPostcode('GY1 1AA', 'GG')).toBe('GY1 1AA')
    for (const bad of ['12345', 'SW1A', 'Q1 1AA', 'SW1A 1AAA']) {
      expect(checkPostcode(bad, 'GB')).toBeNull()
    }
  })

  it('knows Eircodes, ZIP codes and Canadian codes, and is lenient elsewhere', () => {
    expect(checkPostcode('d02x285', 'IE')).toBe('D02 X285')
    expect(checkPostcode('902101234', 'US')).toBe('90210-1234')
    expect(checkPostcode('k1a0b1', 'CA')).toBe('K1A 0B1')
    expect(checkPostcode('75001', 'FR')).toBe('75001')
    expect(checkPostcode('!', 'FR')).toBeNull()
  })
})

describe('address lines', () => {
  it('need real text', () => {
    expect(checkAddressLine('1 High Street')).toBe(true)
    expect(checkAddressLine('..')).toBe(false)
    expect(checkTown('Brighton')).toBe(true)
    expect(checkTown('12')).toBe(false)
  })
})

describe("Google's address parts", () => {
  const c = (longText: string, ...types: string[]) => ({ longText, shortText: longText, types })

  it('make line 1, town and postcode', () => {
    expect(
      toAddress([
        c('10', 'street_number'),
        c('Downing Street', 'route'),
        c('London', 'postal_town'),
        c('SW1A 2AA', 'postal_code'),
        { longText: 'United Kingdom', shortText: 'GB', types: ['country', 'political'] },
      ]),
    ).toEqual({
      country: 'GB',
      line1: '10 Downing Street',
      line2: '',
      postcode: 'SW1A 2AA',
      town: 'London',
    })
  })

  it('put a flat or building on line 1 and the street on line 2', () => {
    expect(
      toAddress([
        c('Flat 3', 'subpremise'),
        c('Albion House', 'premise'),
        c('12', 'street_number'),
        c('Queens Road', 'route'),
        c('Brighton', 'postal_town'),
      ]),
    ).toMatchObject({ line1: 'Flat 3, Albion House', line2: '12 Queens Road', town: 'Brighton' })
  })

  it('put a flat with no building name after the street', () => {
    expect(
      toAddress([
        c('4B', 'subpremise'),
        c('123', 'street_number'),
        c('Main Street', 'route'),
        c('Springfield', 'locality'),
      ]),
    ).toMatchObject({ line1: '123 Main Street', line2: '4B', town: 'Springfield' })
  })
})

describe('address fields in forms', () => {
  const wording = {
    address: 'address',
    phone: 'phone',
    postcode: 'postcode',
    required: 'required',
    town: 'town',
  } as Parameters<typeof readFormFields>[2]
  const field = (name: string, blockType = 'text') => ({ blockType, name, label: name })
  const fields = [
    field('address'),
    field('town'),
    field('postcode'),
    field('phone'),
  ] as unknown as Form['fields']
  const read = (answers: Record<string, string>) =>
    readFormFields(fields, (name) => answers[name] ?? null, wording)

  it('knows address fields by their usual names', () => {
    expect(['line1', 'address', 'addressLine1', 'street_address'].every(isAddressLineField)).toBe(
      true,
    )
    expect(['town', 'city'].every(isTownField)).toBe(true)
    expect(['postcode', 'postalCode', 'zip'].every(isPostcodeField)).toBe(true)
    expect(isAddressLineField('emailAddress')).toBe(false)
  })

  it('refuses a wrong postcode, an empty-looking address line or town, and tidies a good postcode', () => {
    const bad = read({ address: '..', phone: '07912 345678', postcode: '12345', town: '1' })
    expect(bad.errors).toEqual({ address: 'address', postcode: 'postcode', town: 'town' })
    const good = read({ address: '1 High Street', postcode: 'bn11aa', town: 'Brighton' })
    expect(good.errors).toEqual({})
    expect(good.submissionData.find((a) => a.field === 'postcode')?.value).toBe('BN1 1AA')
  })

  it('reads postcodes in the country chosen on the form', () => {
    const withCountry = [...(fields ?? []), field('country', 'select')] as Form['fields']
    const answers: Record<string, string> = { postcode: 'D02 X285', country: 'IE' }
    const ireland = readFormFields(withCountry, (name) => answers[name] ?? null, wording)
    expect(ireland.country).toBe('IE')
    expect(ireland.errors.postcode).toBeUndefined()
  })
})

describe('countries on forms', () => {
  it('takes real codes, reads UK as GB, and falls back to the site', () => {
    expect(countryFrom('ie', 'GB')).toBe('IE')
    expect(countryFrom('UK', 'IE')).toBe('GB')
    expect(countryFrom('XX', 'GB')).toBe('GB')
    expect(countryFrom('EU', 'GB')).toBe('GB')
    expect(countryFrom('', 'GB')).toBe('GB')
    expect(countryFrom('United Kingdom', 'IE')).toBe('IE')
  })
})

describe('maps', () => {
  it('makes a place from a name and address, with none for no address', () => {
    expect(placeOf('The Old Mill', '12 High Street\nGuildford', 'GU1 3AA')).toBe(
      'The Old Mill, 12 High Street, Guildford, GU1 3AA',
    )
    expect(placeOf('The Old Mill', '  ', 'Guildford')).toBe('')
  })

  it("puts an empty Map section at the company's address", () => {
    const settings = { address: '1 Station Road\nWoking', companyName: 'Acme' }
    expect(mapSectionPlace('', settings)).toBe('Acme, 1 Station Road, Woking')
    expect(mapSectionPlace(' Fabric, London ', settings)).toBe('Fabric, London')
    expect(mapSectionPlace(null, { companyName: 'Acme' })).toBe('')
  })

  it('keeps Google Maps off until switched on, and the other modules on until switched off', () => {
    expect(moduleDefaults.maps).toBe(false)
    expect(isModuleOn({}, 'maps')).toBe(false)
    expect(isModuleOn({ features: { maps: { enabled: true } } }, 'maps')).toBe(true)
    expect(isModuleOn({}, 'galleries')).toBe(true)
    expect(isModuleOn({ features: { galleries: { enabled: false } } }, 'galleries')).toBe(false)
    expect(isModuleOn({ features: { galleries: { enabled: null } } }, 'galleries')).toBe(true)
  })
})
