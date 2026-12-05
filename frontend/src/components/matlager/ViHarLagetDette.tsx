import { useState } from 'react'
import { foreslåBruk, summerMengder, type Lagervare, type OppskriftDetail } from '@mealmate/schemas'
import { useBrukLagervarerMutation, useGetLagervarerQuery } from '@/features/matlager/matlagerApi'
import { useSettLagetMutation } from '@/features/oppskrifter/oppskrifterApi'
import { behovFra, type Behov } from '@/lib/matlager'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Input } from '@/components/ui/Input'
import { SkeletonList } from '@/components/ui/Skeleton'

/** "Vi har laget dette" for one oppskrift (on its page, at the porsjoner chosen there) */
export function ViHarLagetOppskrift({ oppskrift, porsjoner, onFerdig }: { oppskrift: OppskriftDetail; porsjoner: number; onFerdig: () => void }) {
  return <ViHarLagetDette oppskriftIder={[oppskrift.id]} behov={behovFra(oppskrift, porsjoner)} onFerdig={onFerdig} />
}

/**
 * The lagervarer of what the dish needed, each "Brukt opp" or "Ligger igjen" with what's left.
 * Starts from foreslåBruk: used up only when the dish needed all of it, otherwise left as it is.
 * Nothing changes until the button is pressed, which also marks the oppskrifter as laget.
 */
export function ViHarLagetDette({ oppskriftIder, behov, onFerdig }: { oppskriftIder: string[]; behov: Behov[]; onFerdig: () => void }) {
  const { data: lagervarer } = useGetLagervarerQuery()
  if (!lagervarer) return <SkeletonList rows={3} />

  const forslag = foreslåBruk(behov, lagervarer)
  if (forslag.length === 0) return <BareLaget oppskriftIder={oppskriftIder} onFerdig={onFerdig} />
  return <Valg oppskriftIder={oppskriftIder} forslag={forslag} behov={behov} onFerdig={onFerdig} />
}

// Nothing from the matlager was used: all that's left is marking it as laget
function BareLaget({ oppskriftIder, onFerdig }: { oppskriftIder: string[]; onFerdig: () => void }) {
  const [settLaget, { isLoading, isError }] = useSettLagetMutation()
  const ferdig = async () => {
    await settLaget({ oppskriftIder, laget: true }).unwrap()
    onFerdig()
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Ingenting av dette ligger i matlageret, så det er ingenting å oppdatere der.</p>
      {isError && <p className="text-sm text-destructive">Kunne ikke lagre. Prøv igjen.</p>}
      <Button variant="primary" onClick={ferdig} disabled={isLoading}>
        Merk som laget
      </Button>
    </div>
  )
}

function Valg({ oppskriftIder, forslag, behov, onFerdig }: {
  oppskriftIder: string[]
  forslag: { lagervare: Lagervare; bruktOpp: boolean; igjen: number | null }[]
  behov: Behov[]
  onFerdig: () => void
}) {
  // Taken from the suggestion once; the household's choices win after that
  const [bruktOpp, setBruktOpp] = useState(() => new Set(forslag.filter((f) => f.bruktOpp).map((f) => f.lagervare.id)))
  const [igjen, setIgjen] = useState<Record<string, string>>(() =>
    Object.fromEntries(forslag.map((f) => [f.lagervare.id, f.igjen === null ? '' : String(f.igjen).replace('.', ',')])),
  )
  const [bruk, { isLoading: bruker, isError: brukFeil }] = useBrukLagervarerMutation()
  const [settLaget, { isLoading: setterLaget, isError: lagetFeil }] = useSettLagetMutation()
  const isLoading = bruker || setterLaget
  const isError = brukFeil || lagetFeil

  const sett = (id: string, brukt: boolean) =>
    setBruktOpp((forrige) => {
      const neste = new Set(forrige)
      if (brukt) neste.add(id)
      else neste.delete(id)
      return neste
    })

  const lagre = async () => {
    // Only amounts that were changed, are valid, and belong to a lagervare with an enhet
    const endret = forslag.flatMap(({ lagervare: l }) => {
      if (bruktOpp.has(l.id) || l.enhet === null) return []
      const mengde = Number(igjen[l.id].replace(',', '.'))
      return mengde > 0 && mengde !== l.mengde ? [{ id: l.id, mengde }] : []
    })
    await bruk({ bruktOpp: [...bruktOpp], igjen: endret }).unwrap()
    await settLaget({ oppskriftIder, laget: true }).unwrap()
    onFerdig()
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Dette lå i matlageret. Sjekk hva som ble brukt opp, og hvor mye som ligger igjen av resten.</p>
      <ul>
        {forslag.map(({ lagervare: l }) => {
          const brukt = bruktOpp.has(l.id)
          const trengte = summerMengder(behov.filter((b) => b.butikkvareId === l.butikkvareId))
          return (
            <li key={l.id} className="flex flex-col gap-2 border-b py-3 last:border-b-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{l.navn}</span>
                <span className="text-xs text-muted-foreground">
                  {[l.oppbevaring, summerMengder([l]), trengte && `brukte ${trengte}`].filter(Boolean).join(' · ')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Chip selected={brukt} onClick={() => sett(l.id, true)} className="h-10">Brukt opp</Chip>
                <Chip selected={!brukt} onClick={() => sett(l.id, false)} className="h-10">Ligger igjen</Chip>
                {!brukt && l.enhet !== null && (
                  <label className="ml-auto flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Input
                      inputMode="decimal"
                      value={igjen[l.id]}
                      onChange={(e) => setIgjen((v) => ({ ...v, [l.id]: e.target.value }))}
                      aria-label={`Hvor mye ${l.navn.toLowerCase()} som ligger igjen`}
                      className="h-10 w-20 px-3 text-right tabular-nums"
                    />
                    {l.enhet}
                  </label>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {isError && <p className="text-sm text-destructive">Kunne ikke lagre. Prøv igjen.</p>}
      <Button variant="primary" onClick={lagre} disabled={isLoading}>
        Oppdater matlageret og merk som laget
      </Button>
    </div>
  )
}
