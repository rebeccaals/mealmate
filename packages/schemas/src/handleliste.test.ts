import { describe, expect, it } from 'vitest'
import {
  behovMengde,
  erHeltHjemme,
  foreslåBruk,
  harAltHjemme,
  harAvvik,
  harNoeSkala,
  kjøptSomMengde,
  matlagerForslag,
  matlagerHint,
  summerMengder,
  vareMengde,
} from './handleliste'
import type { Enhet } from './ingrediens'

const k = (mengde: number | null, enhet: Enhet | null) => ({ mengde, enhet })

describe('summerMengder', () => {
  it('adds amounts with the same enhet', () => {
    expect(summerMengder([k(200, 'g'), k(300, 'g')])).toBe('500 g')
  })

  it('converts within weight and shows kg from 1000 g', () => {
    expect(summerMengder([k(500, 'g'), k(1, 'kg')])).toBe('1,5 kg')
    expect(summerMengder([k(200, 'g'), k(0.3, 'kg')])).toBe('500 g')
  })

  it('converts within volume and picks l, dl or ml', () => {
    expect(summerMengder([k(1, 'dl'), k(200, 'ml')])).toBe('3 dl')
    expect(summerMengder([k(5, 'dl'), k(0.5, 'l')])).toBe('1 l')
    expect(summerMengder([k(50, 'ml')])).toBe('50 ml')
  })

  it('converts teaspoons and tablespoons', () => {
    expect(summerMengder([k(1, 'ss'), k(3, 'ts')])).toBe('2 ss')
    expect(summerMengder([k(1, 'ss'), k(1, 'ts')])).toBe('4 ts')
  })

  it('keeps different kinds side by side in a fixed order', () => {
    expect(summerMengder([k(2, 'ss'), k(250, 'g')])).toBe('250 g + 2 ss')
    expect(summerMengder([k(2, 'fedd'), k(1, 'stk'), k(1, 'l')])).toBe('1 l + 1 stk + 2 fedd')
  })

  it('ignores kilder without an amount', () => {
    expect(summerMengder([k(null, null), k(2, 'stk')])).toBe('2 stk')
    expect(summerMengder([k(null, null)])).toBe('')
  })

  it('rounds to two decimals', () => {
    expect(summerMengder([k(1 / 3, 'stk')])).toBe('0,33 stk')
  })
})

describe('harAvvik', () => {
  it('is false for a vare that is not avkrysset', () => {
    expect(harAvvik({ avkrysset: false, kjøptMengde: null, kilder: [k(2, 'stk')] })).toBe(false)
  })

  it('is false when the need still matches what was bought', () => {
    expect(harAvvik({ avkrysset: true, kjøptMengde: '500 g', kilder: [k(200, 'g'), k(300, 'g')] })).toBe(false)
  })

  it('is true when the need has changed', () => {
    expect(harAvvik({ avkrysset: true, kjøptMengde: '500 g', kilder: [k(700, 'g')] })).toBe(true)
  })

  it('is true when nothing needs the vare any more', () => {
    expect(harAvvik({ avkrysset: true, kjøptMengde: '500 g', kilder: [] })).toBe(true)
  })

  it('handles varer without amounts', () => {
    expect(harAvvik({ avkrysset: true, kjøptMengde: '', kilder: [k(null, null)] })).toBe(false)
  })
})

describe('har hjemme', () => {
  it('subtracts what is at home from what to buy, across units', () => {
    const vare = { kilder: [k(800, 'g')], harHjemme: [k(500, 'g')] }
    expect(vareMengde(vare)).toBe('300 g')
    expect(behovMengde(vare)).toBe('800 g')
    expect(vareMengde({ kilder: [k(1, 'kg')], harHjemme: [k(0.4, 'kg')] })).toBe('600 g')
  })

  it('is all at home when nothing is left, and comes back when the need grows', () => {
    const marked = harAltHjemme([k(500, 'g')])
    expect(erHeltHjemme({ kilder: [k(500, 'g')], harHjemme: marked })).toBe(true)
    expect(erHeltHjemme({ kilder: [k(500, 'g'), k(500, 'g')], harHjemme: marked })).toBe(false)
    expect(vareMengde({ kilder: [k(1, 'kg')], harHjemme: marked })).toBe('500 g')
  })

  it('handles varer without an amount ("salt")', () => {
    const kilder = [k(null, null)]
    expect(harAltHjemme(kilder)).toEqual([k(null, null)])
    expect(erHeltHjemme({ kilder, harHjemme: harAltHjemme(kilder) })).toBe(true)
    expect(erHeltHjemme({ kilder, harHjemme: [] })).toBe(false)
  })

  it('marks every kind of enhet as at home for "har alt"', () => {
    const kilder = [k(250, 'g'), k(2, 'ss')]
    expect(harAltHjemme(kilder)).toEqual([k(250, 'g'), k(6, 'ts')])
    expect(erHeltHjemme({ kilder, harHjemme: harAltHjemme(kilder) })).toBe(true)
  })

  it('offers "har noe" only for one kind of enhet with room for a step', () => {
    expect(harNoeSkala({ kilder: [k(800, 'g')], harHjemme: [] })).toEqual({ enhet: 'g', steg: 50, min: 50, maks: 750, har: 400 })
    expect(harNoeSkala({ kilder: [k(800, 'g')], harHjemme: [k(300, 'g')] })?.har).toBe(300)
    expect(harNoeSkala({ kilder: [k(2, 'kg')], harHjemme: [] })?.steg).toBe(100)
    expect(harNoeSkala({ kilder: [k(1, 'stk')], harHjemme: [] })).toBeNull()
    expect(harNoeSkala({ kilder: [k(250, 'g'), k(2, 'ss')], harHjemme: [] })).toBeNull()
  })

  it('compares an avkrysset vare with what was left to buy', () => {
    expect(harAvvik({ avkrysset: true, kjøptMengde: '300 g', kilder: [k(800, 'g')], harHjemme: [k(500, 'g')] })).toBe(false)
  })
})

describe('matlageret på handlelisten', () => {
  const l = (oppbevaring: string, mengde: number | null, enhet: Enhet | null) => ({ oppbevaring, mengde, enhet })
  const REKKEFØLGE = ['Kjøleskap', 'Fryser', 'Kjøkkenskap', 'Bod']

  it('says where the vare is, counting several in one place', () => {
    expect(matlagerHint([l('Fryser', 1, 'pakke'), l('Kjøleskap', null, null), l('Fryser', null, null)], REKKEFØLGE)).toBe('kjøleskap, fryser (2)')
    expect(matlagerHint([], REKKEFØLGE)).toBe('')
  })

  it('suggests "har alt" when the matlager has enough, converting units', () => {
    expect(matlagerForslag({ kilder: [k(500, 'g')] }, [l('Kjøkkenskap', 1, 'kg')])).toEqual({ type: 'alt' })
    expect(matlagerForslag({ kilder: [k(1, 'l')] }, [l('Kjøleskap', 5, 'dl'), l('Kjøleskap', 5, 'dl')])).toEqual({ type: 'alt' })
  })

  it('suggests "har noe" with the matlager amount when there is less', () => {
    expect(matlagerForslag({ kilder: [k(800, 'g')] }, [l('Fryser', 400, 'g')])).toEqual({ type: 'noe', mengde: 400 })
  })

  it('suggests nothing when amounts are unknown or not comparable', () => {
    expect(matlagerForslag({ kilder: [k(800, 'g')] }, [l('Fryser', 1, 'pakke')])).toBeNull()
    expect(matlagerForslag({ kilder: [k(800, 'g')] }, [l('Fryser', null, null)])).toBeNull()
    expect(matlagerForslag({ kilder: [k(800, 'g')] }, [])).toBeNull()
  })

  it('suggests "har alt" for a vare without an amount ("salt") that is in the matlager', () => {
    expect(matlagerForslag({ kilder: [k(null, null)] }, [l('Kjøkkenskap', null, null)])).toEqual({ type: 'alt' })
  })

  it('starts "har noe" at a given amount', () => {
    expect(harNoeSkala({ kilder: [k(800, 'g')], harHjemme: [] }, 400)?.har).toBe(400)
    expect(harNoeSkala({ kilder: [k(800, 'g')], harHjemme: [] }, 10)?.har).toBe(50)
  })
})

describe('kjøptSomMengde', () => {
  it('is what was left to buy, in base units, when it is one kind of enhet', () => {
    expect(kjøptSomMengde({ avkrysset: true, kjøptMengde: '300 g', kilder: [k(800, 'g')], harHjemme: [k(500, 'g')] })).toEqual(k(300, 'g'))
  })

  it('has no amount for several kinds, or when the need changed after buying', () => {
    expect(kjøptSomMengde({ avkrysset: true, kjøptMengde: '250 g + 2 ss', kilder: [k(250, 'g'), k(2, 'ss')], harHjemme: [] })).toEqual(k(null, null))
    expect(kjøptSomMengde({ avkrysset: true, kjøptMengde: '500 g', kilder: [k(700, 'g')], harHjemme: [] })).toEqual(k(null, null))
  })
})

describe('foreslåBruk', () => {
  const b = (butikkvareId: string, mengde: number | null, enhet: Enhet | null) => ({ butikkvareId, mengde, enhet })
  const l = (id: string, butikkvareId: string, mengde: number | null, enhet: Enhet | null, lagtInn: string) =>
    ({ id, butikkvareId, mengde, enhet, lagtInn })
  const kort = (r: ReturnType<typeof foreslåBruk>) => r.map(({ lagervare, bruktOpp, igjen }) => [lagervare.id, bruktOpp, igjen])

  it('uses up what the dish needed all of, and leaves the rest', () => {
    const r = foreslåBruk([b('kjøtt', 400, 'g'), b('ris', 400, 'g')], [
      l('k', 'kjøtt', 400, 'g', '2026-11-01'),
      l('r', 'ris', 1, 'kg', '2026-11-01'),
    ])
    expect(kort(r)).toEqual([['k', true, null], ['r', false, 0.6]])
  })

  it('uses the oldest first and leaves newer ones alone', () => {
    const r = foreslåBruk([b('kjøtt', 400, 'g')], [
      l('ny', 'kjøtt', 400, 'g', '2026-11-20'),
      l('gammel', 'kjøtt', 400, 'g', '2026-10-01'),
    ])
    expect(kort(r)).toEqual([['gammel', true, null], ['ny', false, 400]])
  })

  it('leaves it as it is when the amounts cannot be compared', () => {
    const r = foreslåBruk([b('kjøtt', 400, 'g'), b('salt', null, null)], [
      l('k', 'kjøtt', 1, 'pakke', '2026-11-01'),
      l('s', 'salt', null, null, '2026-11-01'),
    ])
    expect(kort(r)).toEqual([['k', false, 1], ['s', false, null]])
  })

  it('only lists lagervarer the dish needed', () => {
    expect(foreslåBruk([b('kjøtt', 400, 'g')], [l('m', 'melk', 1, 'l', '2026-11-01')])).toEqual([])
  })
})
