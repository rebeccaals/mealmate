import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ListOrdered } from 'lucide-react'
import { AVDELINGSNAVN, type Avdeling, type Vare } from '@mealmate/schemas'
import {
  useFjernAvkryssedeMutation,
  useGetHandlelisteQuery,
  useSetAvdelingsrekkefølgeMutation,
} from '@/features/handleliste/handlelisteApi'
import LeggTilVare from '@/components/handleliste/LeggTilVare'
import VareRad from '@/components/handleliste/VareRad'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { SkeletonList } from '@/components/ui/Skeleton'

function AvdelingsrekkefølgeEditor({ rekkefølge }: { rekkefølge: Avdeling[] }) {
  const [lagre, { isLoading }] = useSetAvdelingsrekkefølgeMutation()

  const flytt = (index: number, retning: -1 | 1) => {
    const ny = [...rekkefølge]
    ;[ny[index], ny[index + retning]] = [ny[index + retning], ny[index]]
    lagre(ny)
  }

  return (
    <div className="flex flex-col gap-1">
      <p className="mb-2 text-sm text-muted-foreground">Rekkefølgen avdelingene vises i – sett den slik butikken deres er.</p>
      {rekkefølge.map((a, i) => (
        <div key={a} className="flex items-center justify-between border-b py-1 last:border-b-0">
          <span className="font-semibold">{AVDELINGSNAVN[a]}</span>
          <span className="flex gap-1">
            <Button variant="ghost" size="icon" onClick={() => flytt(i, -1)} disabled={isLoading || i === 0} aria-label={`Flytt ${AVDELINGSNAVN[a]} opp`}>
              <ArrowUp size={16} />
            </Button>
            <Button variant="ghost" size="icon" onClick={() => flytt(i, 1)} disabled={isLoading || i === rekkefølge.length - 1} aria-label={`Flytt ${AVDELINGSNAVN[a]} ned`}>
              <ArrowDown size={16} />
            </Button>
          </span>
        </div>
      ))}
    </div>
  )
}

export default function HandlelistePage() {
  // Picks up the other person's changes while the list is open (ADR-006)
  const { data, isLoading } = useGetHandlelisteQuery(undefined, { pollingInterval: 5000, skipPollingIfUnfocused: true })
  const [fjernAvkryssede, { isLoading: fjerner }] = useFjernAvkryssedeMutation()
  const [visRekkefølge, setVisRekkefølge] = useState(false)

  const { grupper, avkryssede } = useMemo(() => {
    const varer = data?.varer ?? []
    const ikkeAvkrysset = varer.filter((v) => !v.avkrysset)
    return {
      grupper: (data?.avdelingsrekkefølge ?? [])
        .map((avdeling) => ({ avdeling, varer: ikkeAvkrysset.filter((v) => v.avdeling === avdeling) }))
        .filter((g) => g.varer.length > 0),
      avkryssede: varer.filter((v) => v.avkrysset) as Vare[],
    }
  }, [data])

  const totalt = data?.varer.length ?? 0
  const tom = !isLoading && totalt === 0
  const andelHandlet = totalt > 0 ? Math.round((100 * avkryssede.length) / totalt) : 0

  return (
    <div className="mx-auto md:max-w-4xl">
      <PageHeader
        title="Handleliste"
        actions={
          <Button variant="secondary" size="icon" onClick={() => setVisRekkefølge(true)} aria-label="Rekkefølge på avdelinger">
            <ListOrdered size={20} />
          </Button>
        }
      >
        {totalt > 0 && (
          <div className="flex flex-col gap-2 md:max-w-sm">
            <span className="text-sm text-muted-foreground">
              {avkryssede.length} av {totalt} varer handlet
            </span>
            <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={andelHandlet} aria-valuemin={0} aria-valuemax={100} aria-label="Handlet">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${andelHandlet}%` }} />
            </div>
          </div>
        )}
      </PageHeader>

      <div className="mb-5 md:max-w-xl">
        <LeggTilVare />
      </div>

      {isLoading && <SkeletonList rows={6} />}
      {tom && (
        <p className="mt-8 text-center text-muted-foreground">
          Handlelisten er tom. Legg til måltider fra ukesmenyen, en oppskrift, eller skriv inn en vare over.
        </p>
      )}

      {/* One card per avdeling, in the household's order. On a wide screen the cards stack in
          columns, newspaper style (reading down each column), so cards of different heights leave no gaps */}
      <div className="md:columns-[20rem] md:gap-4">
        {grupper.map(({ avdeling, varer }) => (
          <Card key={avdeling} className="mb-3 break-inside-avoid px-4 pt-3.5 pb-1 md:mb-4">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold">{AVDELINGSNAVN[avdeling]}</h2>
              <span className="text-xs font-semibold text-muted-foreground">
                {varer.length} {varer.length === 1 ? 'vare' : 'varer'}
              </span>
            </div>
            <ul>
              {varer.map((v) => <VareRad key={v.id} vare={v} />)}
            </ul>
          </Card>
        ))}

        {avkryssede.length > 0 && (
          <Card className="mb-3 break-inside-avoid px-4 pt-2.5 pb-1 md:mb-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold">Handlet ({avkryssede.length})</h2>
              <Button variant="ghost" onClick={() => fjernAvkryssede()} disabled={fjerner} className="-mr-3 px-3 text-muted-foreground">
                Fjern handlede
              </Button>
            </div>
            <ul>
              {avkryssede.map((v) => <VareRad key={v.id} vare={v} />)}
            </ul>
          </Card>
        )}
      </div>

      <Sheet open={visRekkefølge} onClose={() => setVisRekkefølge(false)} title="Rekkefølge på avdelinger">
        {data && <AvdelingsrekkefølgeEditor rekkefølge={data.avdelingsrekkefølge} />}
      </Sheet>
    </div>
  )
}
