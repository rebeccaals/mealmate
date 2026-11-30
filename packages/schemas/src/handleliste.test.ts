import { describe, expect, it } from 'vitest'
import { harAvvik, summerMengder } from './handleliste'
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
