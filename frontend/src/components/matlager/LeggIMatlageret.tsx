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
 * "Legg i matlageret?" when "Fjern handlede" is pressed (in a Sheet), before anything is removed:
 * what was bought, all ticked, each with a suggested oppbevaring you can change. Untick what isn't
 * kept (bananas eaten right away). "Legg inn og fjern" puts the ticked ones in and then removes the
 * handlede varer (`onFjern`); "Bare fjern fra listen" only removes. Closing the Sheet cancels: nothing happens.
 */
export default function LeggIMatlageret({ kjøpt, onFjern, onFerdig }: {
  kjøpt: KjøptVare[]
  onFjern: () => Promise<unknown>
  onFerdig: () => void
}) {
  const [med, setMed] = useState(() => new Set(kjøpt.map((v) => v.butikkvareId)))
  const [oppbevaring, setOppbevaring] = useState<Record<string, Oppbevaring>>(
    () => Object.fromEntries(kjøpt.map((v) => [v.butikkvareId, v.oppbevaring])),
  )
  const [leggInn] = useLeggInnFraHandlelistenMutation()
  const [jobber, setJobber] = useState(false)

  const veksle = (id: string) =>
    setMed((forrige) => {
      const neste = new Set(forrige)
      if (neste.has(id)) neste.delete(id)
      else neste.add(id)
      return neste
    })

  // Into the matlager first: if that fails, nothing has been removed from the handleliste
  const fullfør = async (leggInnValgte: boolean) => {
    setJobber(true)
    try {
      if (leggInnValgte) {
        await leggInn(
          kjøpt
            .filter((v) => med.has(v.butikkvareId))
            .map((v) => ({ butikkvareId: v.butikkvareId, oppbevaring: oppbevaring[v.butikkvareId], mengde: v.mengde, enhet: v.enhet })),
        ).unwrap()
      }
      await onFjern()
      onFerdig()
    } finally {
      setJobber(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Fjern haken på det som ikke skal lagres, og sjekk hvor resten skal stå. De handlede varene fjernes fra handlelisten når du velger under.
      </p>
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
                className="h-10 w-40 shrink-0 pl-3 pr-9 text-sm"
              >
                {OPPBEVARINGER.map((o) => <option key={o} value={o}>{o}</option>)}
              </Select>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => fullfør(true)} disabled={jobber || med.size === 0}>
          Legg inn og fjern ({med.size})
        </Button>
        <Button variant="ghost" onClick={() => fullfør(false)} disabled={jobber}>Bare fjern fra listen</Button>
      </div>
    </div>
  )
}
