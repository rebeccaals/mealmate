import { describe, expect, it } from 'vitest'
import { foreslåOppbevaring } from './lagervare'

describe('foreslåOppbevaring', () => {
  it('suggests where a butikkvare is usually kept from its avdeling', () => {
    expect(foreslåOppbevaring('Frys')).toBe('Fryser')
    expect(foreslåOppbevaring('Meieri')).toBe('Kjøleskap')
    expect(foreslåOppbevaring('KjøttOgFisk')).toBe('Kjøleskap')
    expect(foreslåOppbevaring('Tørrvarer')).toBe('Kjøkkenskap')
    expect(foreslåOppbevaring(null)).toBe('Kjøkkenskap')
  })
})
