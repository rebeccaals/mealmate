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
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import { Tag } from '@/components/ui/Chip'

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
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Input
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          placeholder="Legg til vare, f.eks. «2 l melk»"
          aria-label="Legg til vare"
          autoComplete="off"
          className="flex-1"
        />
        <Button type="submit" variant="primary" size="icon" disabled={isLoading || !tolket.navn} aria-label="Legg til" className="size-12">
          <Plus size={20} />
        </Button>
      </div>

      {/* What the line was read as: amount, a known vare ✓, or a new one with avdeling */}
      {tolket.navn && (
        <div className="flex flex-wrap items-center gap-1.5">
          {tolket.mengde !== null && (
            <Tag>
              {formatMengde(tolket.mengde)} {tolket.enhet !== 'stk' ? tolket.enhet : ''}
            </Tag>
          )}
          {treff ? (
            <Tag className="bg-primary text-primary-foreground">{treff.navn} ✓</Tag>
          ) : (
            <>
              <Tag className="border border-dashed border-white/40 bg-transparent">Ny vare: «{tolket.navn}»</Tag>
              <Select
                value={avdeling ?? ''}
                onChange={(e) => setAvdeling(e.target.value ? (e.target.value as Avdeling) : null)}
                aria-label="Avdeling for ny vare"
                className="h-9 w-auto px-3 text-xs"
              >
                <option value="">Avdeling…</option>
                {AVDELINGER.map((a) => <option key={a} value={a}>{AVDELINGSNAVN[a]}</option>)}
              </Select>
              {forslag.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setTekst(formatIngrediens({ ...tolket, navn: b.navn }))}
                  className="h-9 cursor-pointer rounded-full border border-input px-3 text-xs font-bold transition-colors hover:bg-accent"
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
