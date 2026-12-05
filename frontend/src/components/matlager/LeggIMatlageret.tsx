import { useState } from 'react'
import { OPPBEVARINGER, summerMengder, type Enhet, type Oppbevaring } from '@mealmate/schemas'
import { useLeggInnFraHandlelistenMutation } from '@/features/matlager/matlagerApi'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Select } from '@/components/ui/Input'

/** A bought vare, as it was when "Fjern handlede" was pressed */
export interface KjøptVare {
  butikkvareId: string
  navn: string
  mengde: number | null
  enhet: Enhet | null
  /** Suggested: where it was put last time, or from its avdeling */
  oppbevaring: Oppbevaring
}

/**
 * "Legg i matlageret?" after "Fjern handlede" (in a Sheet): what was bought, all ticked, each with a
 * suggested oppbevaring you can change. Untick what isn't kept (bananas eaten right away).
 * "Hopp over" puts nothing in.
 */
export default function LeggIMatlageret({ kjøpt, onFerdig }: { kjøpt: KjøptVare[]; onFerdig: () => void }) {
  const [med, setMed] = useState(() => new Set(kjøpt.map((v) => v.butikkvareId)))
  const [oppbevaring, setOppbevaring] = useState<Record<string, Oppbevaring>>(
    () => Object.fromEntries(kjøpt.map((v) => [v.butikkvareId, v.oppbevaring])),
  )
  const [leggInn, { isLoading }] = useLeggInnFraHandlelistenMutation()

  const veksle = (id: string) =>
    setMed((forrige) => {
      const neste = new Set(forrige)
      if (neste.has(id)) neste.delete(id)
      else neste.add(id)
      return neste
    })

  const handleLeggInn = async () => {
    await leggInn(
      kjøpt
        .filter((v) => med.has(v.butikkvareId))
        .map((v) => ({ butikkvareId: v.butikkvareId, oppbevaring: oppbevaring[v.butikkvareId], mengde: v.mengde, enhet: v.enhet })),
    ).unwrap()
    onFerdig()
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">Fjern haken på det som ikke skal lagres, og sjekk hvor resten skal stå.</p>
      <ul>
        {kjøpt.map((v) => {
          const valgt = med.has(v.butikkvareId)
          const mengde = summerMengder([v])
          return (
            <li key={v.butikkvareId} className="flex items-center gap-2 border-b last:border-b-0">
              <button
                type="button"
                role="checkbox"
                aria-checked={valgt}
                onClick={() => veksle(v.butikkvareId)}
                className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 text-left"
              >
                <Checkbox checked={valgt} />
                <span className={valgt ? 'min-w-0 truncate font-semibold' : 'min-w-0 truncate font-semibold opacity-50'}>{v.navn}</span>
                {mengde && <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{mengde}</span>}
              </button>
              <Select
                value={oppbevaring[v.butikkvareId]}
                onChange={(e) => setOppbevaring((o) => ({ ...o, [v.butikkvareId]: e.target.value as Oppbevaring }))}
                disabled={!valgt}
                aria-label={`Oppbevaring for ${v.navn}`}
                className="h-10 w-36 shrink-0 px-3 text-sm"
              >
                {OPPBEVARINGER.map((o) => <option key={o} value={o}>{o}</option>)}
              </Select>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={handleLeggInn} disabled={isLoading || med.size === 0}>
          Legg inn ({med.size})
        </Button>
        <Button variant="ghost" onClick={onFerdig}>Hopp over</Button>
      </div>
    </div>
  )
}
