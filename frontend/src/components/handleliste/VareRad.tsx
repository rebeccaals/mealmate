import { useState } from 'react'
import { AlertTriangle, ChevronDown, ChevronUp, X } from 'lucide-react'
import { harAvvik, summerMengder, vareMengde, type Kilde, type Vare } from '@mealmate/schemas'
import { useFjernVareMutation, useKryssAvMutation } from '@/features/handleliste/handlelisteApi'
import { DAGNAVN, ukenummer } from '@/lib/dager'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'

// Short form under the vare, always "Rett (dag)": "Kyllinggryte (man)", or "Middag (tir)"
// when a måltid kilde has no oppskrift title. Manual ones say who added them.
function kortKilde(k: Kilde): string {
  switch (k.type) {
    case 'Måltid': {
      const dag = k.dag ? ` (${DAGNAVN[k.dag].slice(0, 3).toLowerCase()})` : ''
      return `${k.oppskriftTittel ?? k.måltidstype ?? 'Måltid'}${dag}`
    }
    case 'Oppskrift':
      return k.oppskriftTittel ?? 'Slettet oppskrift'
    case 'Manuell':
      return k.lagtTilAv ? `Lagt til av ${k.lagtTilAv}` : 'Lagt til for hånd'
  }
}

// Long form in the expanded details: "Tirsdag middag (uke 48)", "Kyllinggryte · lagt til av Rebecca"
function beskrivKilde(k: Kilde): string {
  switch (k.type) {
    case 'Måltid':
      return k.dag && k.måltidstype && k.ukestart
        ? `${k.oppskriftTittel ? `${k.oppskriftTittel} · ` : ''}${DAGNAVN[k.dag]} ${k.måltidstype.toLowerCase()} (uke ${ukenummer(k.ukestart)})`
        : 'Måltid'
    case 'Oppskrift':
      return `${k.oppskriftTittel ?? 'Slettet oppskrift'}${k.lagtTilAv ? ` · lagt til av ${k.lagtTilAv}` : ''}`
    case 'Manuell':
      return k.lagtTilAv ? `Lagt til av ${k.lagtTilAv}` : 'Lagt til manuelt'
  }
}

export default function VareRad({ vare }: { vare: Vare }) {
  const [åpen, setÅpen] = useState(false)
  const [kryssAv] = useKryssAvMutation()
  const [fjern, { isLoading: fjerner }] = useFjernVareMutation()

  const mengde = vareMengde(vare)
  const avvik = harAvvik(vare)
  // Avkryssede varer show what was bought, not what is needed now
  const visMengde = vare.avkrysset ? vare.kjøptMengde : mengde
  const kilder = [...new Set(vare.kilder.map(kortKilde))].join(', ')

  return (
    <li className="border-b last:border-b-0">
      <div className="flex items-center gap-1">
        {/* Big tap target: the whole row (except the details arrow) toggles the vare */}
        <button
          type="button"
          role="checkbox"
          aria-checked={vare.avkrysset}
          onClick={() => kryssAv({ id: vare.id, avkrysset: !vare.avkrysset, kjøptMengde: vare.avkrysset ? null : mengde })}
          // min-w-0 lets the row shrink, so a long kilde line is cut off with "…" instead of
          // pushing the amount out of the card
          className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 text-left"
        >
          <Checkbox checked={vare.avkrysset} />
          <span className={cn('flex min-w-0 flex-1 flex-col gap-px', vare.avkrysset && 'opacity-50')}>
            <span className={cn('font-semibold', vare.avkrysset && 'line-through')}>{vare.navn}</span>
            {kilder && <span className="truncate text-xs text-muted-foreground">{kilder}</span>}
            {avvik && (
              <span className="mt-0.5 flex items-center gap-1 text-xs text-amber-400">
                <AlertTriangle size={12} aria-hidden />
                {vare.kilder.length === 0 ? 'Trengs ikke lenger' : `Trenger nå ${mengde || 'en annen mengde'}`}
              </span>
            )}
          </span>
          {/* Who ticked it: their initial in a small circle ("Handlet av Rebecca" for screen readers and on hover) */}
          {vare.avkrysset && vare.avkryssetAv && (
            <span
              title={`Handlet av ${vare.avkryssetAv}`}
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground"
            >
              <span aria-hidden>{vare.avkryssetAv.charAt(0).toUpperCase()}</span>
              <span className="sr-only">Handlet av {vare.avkryssetAv}</span>
            </span>
          )}
          {visMengde && (
            <span className={cn('shrink-0 text-sm text-muted-foreground tabular-nums', vare.avkrysset && 'line-through opacity-50')}>
              {visMengde}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setÅpen((v) => !v)}
          aria-expanded={åpen}
          aria-label={åpen ? `Skjul detaljer for ${vare.navn}` : `Vis hvorfor ${vare.navn} står på listen`}
          className="-mr-2 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          {åpen ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
        </button>
      </div>

      {åpen && (
        <div className="mb-3 flex flex-col gap-1.5 rounded-2xl bg-white/6 px-3.5 py-2.5">
          {vare.kilder.length === 0 && <p className="text-xs text-muted-foreground">Ingen kilder lenger.</p>}
          {vare.kilder.map((k) => (
            <p key={k.id} className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span>{beskrivKilde(k)}</span>
              <span className="tabular-nums">{summerMengder([k])}</span>
            </p>
          ))}
          <Button variant="destructive" onClick={() => fjern(vare.id)} disabled={fjerner} className="-ml-3 h-10 self-start px-3">
            <X size={14} aria-hidden /> Fjern fra listen
          </Button>
        </div>
      )}
    </li>
  )
}
