import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import {
  AVDELINGER,
  AVDELINGSNAVN,
  finnButikkvare,
  formatIngrediens,
  formatMengde,
  storForbokstav,
  tolkIngredienslinje,
  type Avdeling,
} from '@mealmate/schemas'
import { useGetButikkvarerQuery } from '@/features/butikkvarer/butikkvarerApi'
import { useLeggTilVareMutation } from '@/features/handleliste/handlelisteApi'

// One line, same format as ingredienser: "melk", "2 l melk", "dopapir"
export default function LeggTilVare() {
  const [tekst, setTekst] = useState('')
  const [avdeling, setAvdeling] = useState<Avdeling | null>(null)
  const { data: butikkvarer = [] } = useGetButikkvarerQuery()
  const [leggTil, { isLoading }] = useLeggTilVareMutation()

  const tolket = tolkIngredienslinje(tekst)
  const treff = tolket.navn ? finnButikkvare(tolket.navn, butikkvarer) : undefined
  const forslag = tolket.navn && !treff
    ? butikkvarer.filter((b) => b.navn.toLowerCase().startsWith(tolket.navn.toLowerCase())).slice(0, 4)
    : []

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!tolket.navn) return
    await leggTil({
      butikkvareNavn: treff?.navn ?? storForbokstav(tolket.navn),
      avdeling: treff ? null : avdeling,
      mengde: tolket.mengde,
      enhet: tolket.enhet,
    }).unwrap()
    setTekst('')
    setAvdeling(null)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-1.5">
      <div className="flex gap-2">
        <input
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          placeholder="Legg til vare, f.eks. «melk» eller «2 l melk»"
          autoComplete="off"
          className="flex-1 rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          type="submit"
          disabled={isLoading || !tolket.navn}
          aria-label="Legg til"
          className="rounded-md bg-primary text-primary-foreground px-3 hover:bg-primary/90 disabled:opacity-50"
        >
          <Plus size={16} />
        </button>
      </div>

      {tolket.navn && (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {tolket.mengde !== null && (
            <span className="rounded bg-secondary px-1.5 py-0.5">
              {formatMengde(tolket.mengde)} {tolket.enhet !== 'stk' ? tolket.enhet : ''}
            </span>
          )}
          {treff ? (
            <span className="rounded bg-secondary px-1.5 py-0.5 font-medium">{treff.navn} ✓</span>
          ) : (
            <>
              <span className="rounded border border-dashed px-1.5 py-0.5">Ny vare: «{tolket.navn}»</span>
              <select
                value={avdeling ?? ''}
                onChange={(e) => setAvdeling(e.target.value ? (e.target.value as Avdeling) : null)}
                aria-label="Avdeling for ny vare"
                className="rounded border bg-background px-1 py-0.5"
              >
                <option value="">Avdeling…</option>
                {AVDELINGER.map((a) => <option key={a} value={a}>{AVDELINGSNAVN[a]}</option>)}
              </select>
              {forslag.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setTekst(formatIngrediens({ ...tolket, navn: b.navn }))}
                  className="rounded border px-1.5 py-0.5 hover:bg-accent"
                >
                  {b.navn}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </form>
  )
}
