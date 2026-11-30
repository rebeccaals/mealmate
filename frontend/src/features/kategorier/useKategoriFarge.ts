import { useCallback } from 'react'
import { KATEGORI_FARGER, type KategoriFarge } from '@/lib/kategoriFarger'
import { useGetKategorierQuery } from './kategorierApi'

/**
 * Returns a function that gives the colour classes for a kategori id, or a neutral grey for an
 * oppskrift with no kategori. Looks the colour up in the list of kategorier, so a colour changed
 * on the Kategorier page shows everywhere at once.
 */
export function useKategoriFarge() {
  const { data: kategorier = [] } = useGetKategorierQuery()

  return useCallback(
    (kategoriId: string | undefined): { farge: KategoriFarge | null; className: string } => {
      const farge = kategorier.find((k) => k.id === kategoriId)?.farge
      if (!farge) return { farge: null, className: 'bg-secondary text-secondary-foreground' }
      return { farge, className: KATEGORI_FARGER[farge].className }
    },
    [kategorier],
  )
}
