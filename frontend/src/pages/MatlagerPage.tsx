import { useMemo, useState } from 'react'
import { OPPBEVARINGER } from '@mealmate/schemas'
import { useGetLagervarerQuery } from '@/features/matlager/matlagerApi'
import EndreLagervare from '@/components/matlager/EndreLagervare'
import LagervareRad from '@/components/matlager/LagervareRad'
import LeggInnLagervare from '@/components/matlager/LeggInnLagervare'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { SearchInput } from '@/components/ui/Input'
import { Sheet } from '@/components/ui/Sheet'
import { SkeletonList } from '@/components/ui/Skeleton'

/**
 * What the household has at home, one card per oppbevaring. Within a card the lagervarer are sorted
 * by name, and several of the same butikkvare come oldest first (the server's order).
 */
export default function MatlagerPage() {
  const { data: lagervarer = [], isLoading } = useGetLagervarerQuery()
  const [søk, setSøk] = useState('')
  const [valgtId, setValgtId] = useState<string | null>(null)
  const valgt = lagervarer.find((l) => l.id === valgtId)

  const grupper = useMemo(() => {
    const s = søk.trim().toLowerCase()
    const treff = s ? lagervarer.filter((l) => l.navn.toLowerCase().includes(s)) : lagervarer
    return OPPBEVARINGER
      .map((oppbevaring) => ({ oppbevaring, lagervarer: treff.filter((l) => l.oppbevaring === oppbevaring) }))
      .filter((g) => g.lagervarer.length > 0)
  }, [lagervarer, søk])

  const tom = !isLoading && lagervarer.length === 0

  return (
    <div className="mx-auto md:max-w-4xl">
      <PageHeader title="Matlager">
        {lagervarer.length > 0 && (
          <SearchInput
            value={søk}
            onChange={(e) => setSøk(e.target.value)}
            placeholder="Søk i matlageret"
            aria-label="Søk i matlageret"
            className="bg-white/10 md:max-w-sm"
          />
        )}
      </PageHeader>

      <Card className="mb-5 p-3.5 md:max-w-xl">
        <LeggInnLagervare />
      </Card>

      {isLoading && <SkeletonList rows={5} />}
      {tom && (
        <p className="mt-8 text-center text-muted-foreground">
          Matlageret er tomt. Legg inn det dere har i kjøleskapet, fryseren, kjøkkenskapet og boden.
        </p>
      )}
      {!tom && søk && grupper.length === 0 && <p className="mt-8 text-center text-muted-foreground">Ingen treff på «{søk}».</p>}

      <div className="md:columns-[20rem] md:gap-4">
        {grupper.map(({ oppbevaring, lagervarer }) => (
          <Card key={oppbevaring} className="mb-3 break-inside-avoid px-4 pt-3.5 pb-1 md:mb-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold">{oppbevaring}</h2>
              <span className="text-xs font-semibold text-muted-foreground">{lagervarer.length}</span>
            </div>
            <ul>
              {lagervarer.map((l) => <LagervareRad key={l.id} lagervare={l} onVelg={() => setValgtId(l.id)} />)}
            </ul>
          </Card>
        ))}
      </div>

      <Sheet open={valgt !== undefined} onClose={() => setValgtId(null)} title={valgt?.navn ?? ''}>
        {valgt && <EndreLagervare key={valgt.id} lagervare={valgt} onFerdig={() => setValgtId(null)} />}
      </Sheet>
    </div>
  )
}
