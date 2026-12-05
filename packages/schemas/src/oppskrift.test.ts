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
    expect(antallIMåltid({ antall: null }, 2)).toBe(2)
  })

  it("is the måltid's own antall for one in stykk", () => {
    expect(antallIMåltid({ antall: 3 }, 4)).toBe(3)
  })
})
