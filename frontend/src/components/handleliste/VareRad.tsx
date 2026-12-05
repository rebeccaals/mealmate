import { useState } from 'react'
import { AlertTriangle, ChevronDown, ChevronUp, House, Minus, Plus, SearchX, Undo2, X } from 'lucide-react'
import {
  behovMengde,
  erHeltHjemme,
  harAltHjemme,
  harAvvik,
  harNoeSkala,
  matlagerForslag,
  matlagerHint,
  OPPBEVARINGER,
  summerMengder,
  vareMengde,
  type Kilde,
  type Lagervare,
  type Vare,
} from '@mealmate/schemas'
import {
  useFjernVareMutation,
  useKryssAvMutation,
  useSetHarHjemmeMutation,
  useSetIkkeFunnetMutation,
} from '@/features/handleliste/handlelisteApi'
import { DAGNAVN, ukenummer } from '@/lib/dager'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Chip } from '@/components/ui/Chip'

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

// "Har dere dette hjemme?" in the vare's details: all of it, or some with − / +. Tapping the chosen
// one again clears it. "Har noe" is only offered when the need is one kind of enhet (harNoeSkala).
// What's in the matlager is listed above, and the choice it points to is marked "forslag" — but
// nothing is applied until you tap it.
function HarHjemmeValg({ vare, lagervarer }: { vare: Vare; lagervarer: Lagervare[] }) {
  const [sett] = useSetHarHjemmeMutation()
  const forslag = matlagerForslag(vare, lagervarer)
  const skala = harNoeSkala(vare, forslag?.type === 'noe' ? forslag.mengde : undefined)
  const alt = erHeltHjemme(vare)
  const noe = vare.harHjemme.length > 0 && !alt
  const ingenValgt = !alt && !noe

  const settMengde = (mengde: number) => sett({ id: vare.id, mengder: [{ mengde, enhet: skala!.enhet }] })

  return (
    <div className="flex flex-col gap-2.5">
      <span className="text-xs text-muted-foreground">Har dere {vare.navn.toLowerCase()} hjemme?</span>
      {lagervarer.length > 0 && (
        <span className="flex items-start gap-1.5 text-xs text-primary">
          <House size={13} aria-hidden className="mt-px shrink-0" />
          <span>
            I matlageret:{' '}
            {lagervarer.map((l) => [l.oppbevaring, summerMengder([l])].filter(Boolean).join(' · ')).join(', ')}
          </span>
        </span>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Chip
          selected={alt}
          onClick={() => sett({ id: vare.id, mengder: alt ? [] : harAltHjemme(vare.kilder) })}
          className="h-10"
        >
          Har alt hjemme
          {ingenValgt && forslag?.type === 'alt' && <ForslagMerke />}
        </Chip>
        {skala && (
          <Chip selected={noe} onClick={() => (noe ? sett({ id: vare.id, mengder: [] }) : settMengde(skala.har))} className="h-10">
            Har noe
            {ingenValgt && forslag?.type === 'noe' && <ForslagMerke />}
          </Chip>
        )}
      </div>
      {noe && skala && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Har</span>
          <Button
            variant="secondary"
            size="icon"
            onClick={() => settMengde(Math.max(skala.min, skala.har - skala.steg))}
            disabled={skala.har <= skala.min}
            aria-label="Mindre"
            className="size-10"
          >
            <Minus size={16} aria-hidden />
          </Button>
          <span className="min-w-16 text-center font-bold tabular-nums">{summerMengder([{ mengde: skala.har, enhet: skala.enhet }])}</span>
          <Button
            variant="secondary"
            size="icon"
            onClick={() => settMengde(Math.min(skala.maks, skala.har + skala.steg))}
            disabled={skala.har >= skala.maks}
            aria-label="Mer"
            className="size-10"
          >
            <Plus size={16} aria-hidden />
          </Button>
          <span className="text-muted-foreground">→ kjøp {vareMengde(vare)}</span>
        </div>
      )}
    </div>
  )
}

function ForslagMerke() {
  return <span className="ml-1.5 rounded-full bg-kategori-gul/20 px-2 py-0.5 text-[11px] font-bold text-kategori-gul">forslag</span>
}

export default function VareRad({ vare, lagervarer = [] }: { vare: Vare; lagervarer?: Lagervare[] }) {
  const [åpen, setÅpen] = useState(false)
  const [kryssAv] = useKryssAvMutation()
  const [fjern, { isLoading: fjerner }] = useFjernVareMutation()
  const [setIkkeFunnet] = useSetIkkeFunnetMutation()

  const mengde = vareMengde(vare)
  // All of it at home (until moved down to the "Har hjemme" card, it stays here)
  const hjemme = !vare.avkrysset && !vare.ikkeFunnet && erHeltHjemme(vare)
  // Bought, ikke funnet or at home: nothing to get in the store, so crossed out
  const ferdig = vare.avkrysset || vare.ikkeFunnet || hjemme
  const avvik = harAvvik(vare)
  // Avkryssede varer show what was bought, har hjemme ones what was needed, the rest what's left to buy
  const visMengde = vare.avkrysset ? vare.kjøptMengde : hjemme ? behovMengde(vare) : mengde
  const kilder = [...new Set(vare.kilder.map(kortKilde))].join(', ')
  // Some of it is at home: shown under the name, the amount on the right is what's left to buy
  const harNoeHjemme = vare.harHjemme.length > 0 && !erHeltHjemme(vare) ? summerMengder(vare.harHjemme) : ''
  // Where the matlager has it, until it's bought or marked: "Har i fryser (2), kjøleskap"
  const iMatlageret = !ferdig && vare.harHjemme.length === 0 ? matlagerHint(lagervarer, OPPBEVARINGER) : ''

  return (
    <li className="border-b last:border-b-0">
      <div className="flex items-center gap-1">
        {/* Big tap target: the whole row (except the details arrow) toggles the vare. An ikke funnet
            vare is ticked as bought if you tap it (found it after all) */}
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
          <span className={cn('flex min-w-0 flex-1 flex-col gap-px', ferdig && 'opacity-50')}>
            <span className={cn('font-semibold', ferdig && 'line-through')}>{vare.navn}</span>
            {kilder && <span className="truncate text-xs text-muted-foreground">{kilder}</span>}
            {harNoeHjemme && <span className="text-xs text-primary">har {harNoeHjemme} hjemme</span>}
            {iMatlageret && (
              <span className="flex items-center gap-1 text-xs text-primary">
                <House size={12} aria-hidden className="shrink-0" />
                <span className="truncate">Har i {iMatlageret}</span>
              </span>
            )}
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
          {hjemme && (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-primary">
              <House size={11} aria-hidden /> Har hjemme
            </span>
          )}
          {/* Ikke funnet gets its own yellow mark where the initial would be */}
          {vare.ikkeFunnet && (
            <span className="shrink-0 rounded-full bg-kategori-gul/20 px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-kategori-gul">
              Ikke funnet
            </span>
          )}
          {visMengde && (
            <span className={cn('shrink-0 text-sm text-muted-foreground tabular-nums', ferdig && 'line-through opacity-50')}>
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
          {/* Still there for a har hjemme vare, so "Har alt hjemme" can be tapped again to undo it */}
          {!vare.avkrysset && !vare.ikkeFunnet && (
            <div className="mb-1.5 border-b border-white/10 pb-3">
              <HarHjemmeValg vare={vare} lagervarer={lagervarer} />
            </div>
          )}
          {vare.kilder.length === 0 && <p className="text-xs text-muted-foreground">Ingen kilder lenger.</p>}
          {vare.kilder.map((k) => (
            <p key={k.id} className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span>{beskrivKilde(k)}</span>
              <span className="tabular-nums">{summerMengder([k])}</span>
            </p>
          ))}
          <div className="-ml-3 flex flex-wrap">
            {vare.ikkeFunnet ? (
              <Button variant="ghost" onClick={() => setIkkeFunnet({ id: vare.id, ikkeFunnet: false })} className="h-10 px-3 text-primary">
                <Undo2 size={14} aria-hidden /> Angre «ikke funnet»
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setIkkeFunnet({ id: vare.id, ikkeFunnet: true })} className="h-10 px-3 text-primary">
                <SearchX size={14} aria-hidden /> Ikke funnet
              </Button>
            )}
            <Button variant="destructive" onClick={() => fjern(vare.id)} disabled={fjerner} className="h-10 px-3">
              <X size={14} aria-hidden /> Fjern fra listen
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}
