import { useCallback } from 'react'
import { fargeEtterPlass, KATEGORI_FARGER, type KategoriFarge } from '@/lib/kategoriFarger'
import { useGetKategorierQuery } from './kategorierApi'

/**
 * Returns a function that gives the colour classes for a kategori id, or for an
 * oppskrift with no kategori. Every page asks this hook, so when kategorier get
 * their own stored colour (step 11e) only this file has to change.
 */
export function useKategoriFarge() {
  const { data: kategorier = [] } = useGetKategorierQuery()
  const ider = kategorier.map((k) => k.id).join(',')

  return useCallback(
    (kategoriId: string | undefined): { farge: KategoriFarge | null; className: string } => {
      if (!kategoriId) return { farge: null, className: 'bg-secondary text-secondary-foreground' }
      const farge = fargeEtterPlass(kategoriId, ider.split(','))
      return { farge, className: KATEGORI_FARGER[farge].className }
    },
    [ider],
  )
}
