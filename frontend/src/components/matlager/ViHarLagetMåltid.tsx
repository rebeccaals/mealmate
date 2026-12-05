import { ChevronLeft } from 'lucide-react'
import { antallIMåltid, type MåltidResponse } from '@mealmate/schemas'
import { useGetOppskrifterMedIderQuery } from '@/features/oppskrifter/oppskrifterApi'
import { behovFra } from '@/lib/matlager'
import { ViHarLagetDette } from '@/components/matlager/ViHarLagetDette'
import { Button } from '@/components/ui/Button'
import { SkeletonList } from '@/components/ui/Skeleton'

/** "Vi har laget dette" for a måltid: all its oppskrifter, at the måltid's porsjoner (or the antall chosen for one that makes "brød"). Shown in place of the måltid panel */
export default function ViHarLagetMåltid({ måltid, onTilbake }: { måltid: MåltidResponse; onTilbake: () => void }) {
  const { data: oppskrifter } = useGetOppskrifterMedIderQuery(måltid.oppskrifter.map((o) => o.id))
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" onClick={onTilbake} aria-label="Tilbake til måltidet" className="-ml-2">
          <ChevronLeft size={20} />
        </Button>
        <h3 className="text-lg font-extrabold">Vi har laget dette</h3>
      </div>
      {oppskrifter ? (
        <ViHarLagetDette oppskriftIder={måltid.oppskrifter.map((o) => o.id)} behov={oppskrifter.flatMap((o) => behovFra(o, antallIMåltid(måltid.oppskrifter.find((m) => m.id === o.id) ?? { antall: null }, måltid.porsjoner)))} onFerdig={onTilbake} />
      ) : (
        <SkeletonList rows={3} />
      )}
    </div>
  )
}
