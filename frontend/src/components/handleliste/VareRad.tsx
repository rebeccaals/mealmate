import { useState } from 'react'
import { AlertTriangle, Check, ChevronDown, ChevronUp, X } from 'lucide-react'
import { harAvvik, summerMengder, vareMengde, type Kilde, type Vare } from '@mealmate/schemas'
import { useFjernVareMutation, useKryssAvMutation } from '@/features/handleliste/handlelisteApi'
import { DAGNAVN, ukenummer } from '@/lib/dager'

// "Tirsdag middag (uke 48)", "Kyllinggryte · lagt til av Rebecca", "Lagt til av Nicolay"
function beskrivKilde(k: Kilde): string {
  switch (k.type) {
    case 'Måltid':
      return k.dag && k.måltidstype && k.ukestart
        ? `${DAGNAVN[k.dag]} ${k.måltidstype.toLowerCase()} (uke ${ukenummer(k.ukestart)})`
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

  return (
    <li className="rounded-md border bg-card">
      <div className="flex items-center gap-3 px-3 py-2.5">
        {/* Big tap target: the whole left part toggles the vare */}
        <button
          onClick={() => kryssAv({ id: vare.id, avkrysset: !vare.avkrysset, kjøptMengde: vare.avkrysset ? null : mengde })}
          className="flex flex-1 items-center gap-3 text-left"
          aria-label={vare.avkrysset ? `Fjern avkrysning for ${vare.navn}` : `Kryss av ${vare.navn}`}
        >
          <span
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
              vare.avkrysset ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground'
            }`}
          >
            {vare.avkrysset && <Check size={14} />}
          </span>
          <span className="flex-1">
            <span className={`text-sm ${vare.avkrysset ? 'text-muted-foreground line-through' : ''}`}>
              {vare.navn}
              {/* Avkryssede varer show what was bought, not what is needed now */}
              {(vare.avkrysset ? vare.kjøptMengde : mengde) && (
                <span className="ml-1.5 text-muted-foreground">{vare.avkrysset ? vare.kjøptMengde : mengde}</span>
              )}
            </span>
            {vare.avkrysset && vare.avkryssetAv && (
              <span className="block text-xs text-muted-foreground">✓ {vare.avkryssetAv}</span>
            )}
            {avvik && (
              <span className="mt-0.5 flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                <AlertTriangle size={12} />
                {vare.kilder.length === 0 ? 'Trengs ikke lenger' : `Trenger nå ${mengde || 'en annen mengde'}`}
              </span>
            )}
          </span>
        </button>
        <button
          onClick={() => setÅpen((v) => !v)}
          aria-label={åpen ? 'Skjul detaljer' : 'Vis hvorfor varen står på listen'}
          className="text-muted-foreground hover:text-foreground"
        >
          {åpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {åpen && (
        <div className="border-t px-3 py-2 space-y-1.5">
          {vare.kilder.length === 0 && <p className="text-xs text-muted-foreground">Ingen kilder lenger.</p>}
          {vare.kilder.map((k) => (
            <p key={k.id} className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span>{beskrivKilde(k)}</span>
              <span className="tabular-nums">{summerMengder([k])}</span>
            </p>
          ))}
          <button
            onClick={() => fjern(vare.id)}
            disabled={fjerner}
            className="flex items-center gap-1 text-xs text-destructive hover:underline disabled:opacity-50"
          >
            <X size={12} /> Fjern fra listen
          </button>
        </div>
      )}
    </li>
  )
}
