import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronsDownUp, ChevronsUpDown, ChevronUp, ListOrdered } from 'lucide-react'
import {
  AVDELINGSNAVN,
  behovMengde,
  erHeltHjemme,
  foreslåOppbevaringFor,
  kjøptSomMengde,
  type Avdeling,
  type Lagervare,
  type Vare,
} from '@mealmate/schemas'
import {
  useFjernAvkryssedeMutation,
  useGetHandlelisteQuery,
  useSetAvdelingsrekkefølgeMutation,
  useSetHarHjemmeMutation,
} from '@/features/handleliste/handlelisteApi'
import { useGetLagervarerQuery } from '@/features/matlager/matlagerApi'
import LeggTilVare from '@/components/handleliste/LeggTilVare'
import LeggIMatlageret, { type KjøptVare } from '@/components/matlager/LeggIMatlageret'
import VareRad from '@/components/handleliste/VareRad'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Sheet } from '@/components/ui/Sheet'
import { SkeletonList } from '@/components/ui/Skeleton'

// All of it at home, and not bought or ikke funnet
const erHjemme = (v: Vare) => !v.avkrysset && !v.ikkeFunnet && erHeltHjemme(v)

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
  const { data: lagervarer } = useGetLagervarerQuery()
  const [setHarHjemme] = useSetHarHjemmeMutation()
  const [visRekkefølge, setVisRekkefølge] = useState(false)
  const [visHjemme, setVisHjemme] = useState(true)
  // The varer whose details are open (the arrow on each row, or all at once from the header)
  const [åpne, setÅpne] = useState<Set<string>>(new Set())
  // What was bought, for "Legg i matlageret?" — open while this is set
  const [kjøpt, setKjøpt] = useState<KjøptVare[] | null>(null)

  // Which har hjemme varer are in the "Har hjemme" card at the bottom: the ones that were at home
  // when the list was first shown, and the ones moved there with "Flytt det dere har hjemme nederst".
  // Marking a vare now leaves it where it is (crossed out), so the list doesn't jump while you go through it
  const [nederst, setNederst] = useState<Set<string> | null>(null)
  if (data && nederst === null) setNederst(new Set(data.varer.filter(erHjemme).map((v) => v.id)))

  // The rest stay in their avdeling; avkryssede and har hjemme varer just crossed out
  const { grupper, iListen, hjemme, alleHjemme, venter } = useMemo(() => {
    const varer = data?.varer ?? []
    const alleHjemme = varer.filter(erHjemme)
    const hjemme = alleHjemme.filter((v) => nederst?.has(v.id))
    const iListen = varer.filter((v) => !hjemme.includes(v))
    return {
      hjemme,
      alleHjemme,
      venter: alleHjemme.filter((v) => !nederst?.has(v.id)),
      iListen,
      grupper: (data?.avdelingsrekkefølge ?? [])
        .map((avdeling) => ({ avdeling, varer: iListen.filter((v) => v.avdeling === avdeling) }))
        .filter((g) => g.varer.length > 0),
    }
  }, [data, nederst])

  const veksle = (id: string) =>
    setÅpne((s) => {
      const neste = new Set(s)
      if (neste.has(id)) neste.delete(id)
      else neste.add(id)
      return neste
    })
  // If any are open, the button closes them all; otherwise it opens all
  const noenÅpne = iListen.some((v) => åpne.has(v.id))
  const veksleAlle = () => setÅpne(noenÅpne ? new Set() : new Set(iListen.map((v) => v.id)))

  const flyttNed = () => setNederst((s) => new Set([...(s ?? []), ...venter.map((v) => v.id)]))
  const trengerLikevel = (id: string) => {
    setHarHjemme({ id, mengder: [] })
    setNederst((s) => new Set([...(s ?? [])].filter((x) => x !== id)))
  }

  // What the matlager has of each butikkvare, for the 🏠 line and the suggestions in a vare's details
  const iMatlageret = useMemo(() => {
    const kart = new Map<string, Lagervare[]>()
    for (const l of lagervarer ?? []) kart.set(l.butikkvareId, [...(kart.get(l.butikkvareId) ?? []), l])
    return kart
  }, [lagervarer])

  const fjern = () => fjernAvkryssede(alleHjemme.map((v) => v.id)).unwrap()

  // "Fjern handlede": if anything was bought (not ikke funnet, not har hjemme), first ask "Legg i
  // matlageret?" — nothing is removed until you choose there, and closing it cancels. Otherwise
  // (only har hjemme / ikke funnet varer) remove straight away
  const fjernHandlede = async () => {
    const kjøptNå: KjøptVare[] = iListen
      .filter((v) => v.avkrysset)
      .map((v) => {
        const { mengde, enhet } = kjøptSomMengde(v)
        return {
          butikkvareId: v.butikkvareId,
          navn: v.navn,
          mengde,
          enhet,
          oppbevaring: foreslåOppbevaringFor(v.butikkvareId, v.avdeling, lagervarer ?? []),
        }
      })
    if (kjøptNå.length > 0) setKjøpt(kjøptNå)
    else await fjern()
  }

  // Har hjemme varer aren't counted, wherever they are
  const totalt = iListen.filter((v) => !erHjemme(v)).length
  // Bought or ikke funnet: both are done with in the store
  const antallHandlet = iListen.filter((v) => v.avkrysset || v.ikkeFunnet).length
  const tom = !isLoading && totalt === 0 && alleHjemme.length === 0
  const andelHandlet = totalt > 0 ? Math.round((100 * antallHandlet) / totalt) : 0

  return (
    <div className="mx-auto md:max-w-4xl">
      <PageHeader
        title="Handleliste"
        actions={
          <>
            {(antallHandlet > 0 || alleHjemme.length > 0) && (
              <Button variant="secondary" onClick={fjernHandlede} disabled={fjerner}>
                Fjern handlede
              </Button>
            )}
            {iListen.length > 0 && (
              <Button
                variant="secondary"
                size="icon"
                onClick={veksleAlle}
                aria-label={noenÅpne ? 'Skjul detaljer for alle varer' : 'Vis detaljer for alle varer'}
                title={noenÅpne ? 'Skjul detaljer for alle varer' : 'Vis detaljer for alle varer'}
              >
                {noenÅpne ? <ChevronsDownUp size={20} /> : <ChevronsUpDown size={20} />}
              </Button>
            )}
            <Button variant="secondary" size="icon" onClick={() => setVisRekkefølge(true)} aria-label="Rekkefølge på avdelinger">
              <ListOrdered size={20} />
            </Button>
          </>
        }
      >
        {totalt > 0 && (
          <div className="flex flex-col gap-2 md:max-w-sm">
            <span className="text-sm text-muted-foreground">
              {antallHandlet} av {totalt} varer handlet
            </span>
            <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuenow={andelHandlet} aria-valuemin={0} aria-valuemax={100} aria-label="Handlet">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${andelHandlet}%` }} />
            </div>
          </div>
        )}
      </PageHeader>

      {/* The move button sits next to the field; on a phone, where there's no room, it wraps under it */}
      <div className="mb-5 flex flex-wrap items-start gap-2">
        <div className="min-w-64 flex-1 md:max-w-xl">
          <LeggTilVare />
        </div>
        {venter.length > 0 && (
          <Button variant="secondary" onClick={flyttNed} className="h-12 shrink-0">
            Flytt det dere har hjemme nederst ({venter.length})
          </Button>
        )}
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
              {varer.map((v) => <VareRad
                  key={v.id}
                  vare={v}
                  lagervarer={iMatlageret.get(v.butikkvareId) ?? []}
                  åpen={åpne.has(v.id)}
                  onVeksle={() => veksle(v.id)}
                />)}
            </ul>
          </Card>
        ))}

        {/* What the household has all of at home: not bought, out of the way. "Fjern handlede" clears it */}
        {hjemme.length > 0 && (
          <Card className="mb-3 break-inside-avoid border-dashed bg-white/5 px-4 py-1 md:mb-4">
            <button
              type="button"
              onClick={() => setVisHjemme((v) => !v)}
              aria-expanded={visHjemme}
              className="flex min-h-12 w-full cursor-pointer items-center justify-between text-left"
            >
              <h2 className="text-lg font-extrabold">Har hjemme ({hjemme.length})</h2>
              {visHjemme ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
            </button>
            {visHjemme && (
              <ul>
                {hjemme.map((v) => (
                  <li key={v.id} className="flex min-h-12 items-center justify-between gap-2 border-t">
                    <span className="min-w-0 truncate text-muted-foreground">
                      {v.navn}
                      {behovMengde(v) && <span className="text-sm"> · {behovMengde(v)}</span>}
                    </span>
                    <Button
                      variant="ghost"
                      onClick={() => trengerLikevel(v.id)}
                      className="-mr-3 shrink-0 px-3 text-sm text-primary"
                    >
                      Trenger likevel
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

      </div>

      <Sheet open={kjøpt !== null} onClose={() => setKjøpt(null)} title="Legg i matlageret?" midtstilt>
        {kjøpt && <LeggIMatlageret kjøpt={kjøpt} onFjern={fjern} onFerdig={() => setKjøpt(null)} />}
      </Sheet>

      <Sheet open={visRekkefølge} onClose={() => setVisRekkefølge(false)} title="Rekkefølge på avdelinger">
        {data && <AvdelingsrekkefølgeEditor rekkefølge={data.avdelingsrekkefølge} />}
      </Sheet>
    </div>
  )
}
