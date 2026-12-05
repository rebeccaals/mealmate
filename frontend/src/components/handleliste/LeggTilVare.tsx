import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { storForbokstav, type Avdeling } from '@mealmate/schemas'
import { useLeggTilVareMutation } from '@/features/handleliste/handlelisteApi'
import { useVarelinje } from '@/features/butikkvarer/useVarelinje'
import { VarelinjeTolkning } from '@/components/butikkvarer/Varelinje'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

// One line, same format as ingredienser: "melk", "2 l melk", "dopapir"
export default function LeggTilVare() {
  const [tekst, setTekst] = useState('')
  const [avdeling, setAvdeling] = useState<Avdeling | null>(null)
  const { tolket, treff } = useVarelinje(tekst)
  const [leggTil, { isLoading }] = useLeggTilVareMutation()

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
      <VarelinjeTolkning tekst={tekst} setTekst={setTekst} avdeling={avdeling} setAvdeling={setAvdeling} />
    </form>
  )
}
