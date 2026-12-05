import { describe, expect, it } from 'vitest'
import { antallIMåltid, formatUtbytte } from './oppskrift'

describe('formatUtbytte', () => {
  it('says porsjon or porsjoner when there is no stykk', () => {
    expect(formatUtbytte(1, null)).toBe('1 porsjon')
    expect(formatUtbytte(4, null)).toBe('4 porsjoner')
    expect(formatUtbytte(4, '')).toBe('4 porsjoner')
  })

  it('uses the stykk as written', () => {
    expect(formatUtbytte(1, 'brød')).toBe('1 brød')
    expect(formatUtbytte(12, 'boller')).toBe('12 boller')
  })
})

describe('antallIMåltid', () => {
  it("follows the måltid's porsjoner for an oppskrift in porsjoner", () => {
    expect(antallIMåltid({ porsjoner: 4, stykk: null }, 2)).toBe(2)
  })

  it('is the whole oppskrift for one in stykk', () => {
    expect(antallIMåltid({ porsjoner: 1, stykk: 'brød' }, 4)).toBe(1)
  })
})
