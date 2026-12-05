import { describe, expect, it } from 'vitest'
import { foreslåOppbevaring, foreslåOppbevaringFor } from './lagervare'

describe('foreslåOppbevaring', () => {
  it('suggests where a butikkvare is usually kept from its avdeling', () => {
    expect(foreslåOppbevaring('Frys')).toBe('Fryser')
    expect(foreslåOppbevaring('Meieri')).toBe('Kjøleskap')
    expect(foreslåOppbevaring('KjøttOgFisk')).toBe('Kjøleskap')
    expect(foreslåOppbevaring('Tørrvarer')).toBe('Kjøkkenskap')
    expect(foreslåOppbevaring(null)).toBe('Kjøkkenskap')
  })
})

describe('foreslåOppbevaringFor', () => {
  const l = (butikkvareId: string, oppbevaring: 'Kjøleskap' | 'Fryser' | 'Kjøkkenskap' | 'Bod', lagtInn: string) => ({ butikkvareId, oppbevaring, lagtInn })

  it('uses where the newest lagervare of the butikkvare is', () => {
    const lagervarer = [l('ris', 'Kjøkkenskap', '2026-10-01T10:00:00Z'), l('ris', 'Bod', '2026-11-01T10:00:00Z'), l('melk', 'Kjøleskap', '2026-12-01T10:00:00Z')]
    expect(foreslåOppbevaringFor('ris', 'Tørrvarer', lagervarer)).toBe('Bod')
  })

  it('falls back to the avdeling when it is not in the matlager', () => {
    expect(foreslåOppbevaringFor('kjøttdeig', 'KjøttOgFisk', [])).toBe('Kjøleskap')
  })
})
