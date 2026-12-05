import { finnButikkvare, tolkIngredienslinje } from '@mealmate/schemas'
import { useGetButikkvarerQuery } from '@/features/butikkvarer/butikkvarerApi'

/**
 * Reads one line in the ingrediens format ("2 l melk", "dopapir"): the amount, and the butikkvare it
 * matches (`treff`) or, for a new one, up to four butikkvarer whose name starts the same way.
 */
export function useVarelinje(tekst: string) {
  const { data: butikkvarer = [] } = useGetButikkvarerQuery()
  const tolket = tolkIngredienslinje(tekst)
  const treff = tolket.navn ? finnButikkvare(tolket.navn, butikkvarer) : undefined
  const forslag = tolket.navn && !treff
    ? butikkvarer.filter((b) => b.navn.toLowerCase().startsWith(tolket.navn.toLowerCase())).slice(0, 4)
    : []
  return { tolket, treff, forslag }
}
