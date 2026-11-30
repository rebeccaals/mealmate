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
import { SkeletonList } from '@/components/ui/Skeleton'

function AvdelingsrekkefølgeEditor({ rekkefølge }: { rekkefølge: Avdeling[] }) {
  const [lagre, { isLoading }] = useSetAvdelingsrekkefølgeMutation()

  const flytt = (index: number, retning: -1 | 1) => {
    const ny = [...rekkefølge]
    ;[ny[index], ny[index + retning]] = [ny[index + retning], ny[index]]
    lagre(ny)
  }

  return (
    <div className="rounded-md border bg-card p-3 space-y-1">
      <p className="text-xs text-muted-foreground mb-2">Rekkefølgen avdelingene vises i – sett den slik butikken deres er.</p>
      {rekkefølge.map((a, i) => (
        <div key={a} className="flex items-center justify-between text-sm">
          <span>{AVDELINGSNAVN[a]}</span>
          <span className="flex gap-1">
            <button onClick={() => flytt(i, -1)} disabled={isLoading || i === 0} aria-label={`Flytt ${AVDELINGSNAVN[a]} opp`} className="p-1 disabled:opacity-30">
              <ArrowUp size={14} />
            </button>
            <button onClick={() => flytt(i, 1)} disabled={isLoading || i === rekkefølge.length - 1} aria-label={`Flytt ${AVDELINGSNAVN[a]} ned`} className="p-1 disabled:opacity-30">
              <ArrowDown size={14} />
            </button>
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

  const tom = !isLoading && (data?.varer.length ?? 0) === 0

  return (
    <div className="space-y-5 pb-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Handleliste</h1>
        <button
          onClick={() => setVisRekkefølge((v) => !v)}
          aria-label="Rekkefølge på avdelinger"
          title="Rekkefølge på avdelinger"
          className={`rounded-md p-1.5 hover:bg-accent ${visRekkefølge ? 'text-primary' : 'text-muted-foreground'}`}
        >
          <ListOrdered size={18} />
        </button>
      </div>

      {visRekkefølge && data && <AvdelingsrekkefølgeEditor rekkefølge={data.avdelingsrekkefølge} />}

      <LeggTilVare />

      {isLoading && <SkeletonList rows={6} />}
      {tom && (
        <p className="text-sm text-muted-foreground text-center mt-8">
          Handlelisten er tom. Legg til måltider fra ukesmenyen, en oppskrift, eller skriv inn en vare over.
        </p>
      )}

      {grupper.map(({ avdeling, varer }) => (
        <section key={avdeling}>
          <h2 className="mb-1.5 text-sm font-medium text-muted-foreground">{AVDELINGSNAVN[avdeling]}</h2>
          <ul className="space-y-1.5">
            {varer.map((v) => <VareRad key={v.id} vare={v} />)}
          </ul>
        </section>
      ))}

      {avkryssede.length > 0 && (
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <h2 className="text-sm font-medium text-muted-foreground">Handlet ({avkryssede.length})</h2>
            <button
              onClick={() => fjernAvkryssede()}
              disabled={fjerner}
              className="text-xs text-muted-foreground hover:text-foreground hover:underline disabled:opacity-50"
            >
              Fjern handlede varer
            </button>
          </div>
          <ul className="space-y-1.5">
            {avkryssede.map((v) => <VareRad key={v.id} vare={v} />)}
          </ul>
        </section>
      )}
    </div>
  )
}
