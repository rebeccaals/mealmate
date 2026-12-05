import { useState, type FormEvent } from 'react'
import { Plus } from 'lucide-react'
import { foreslåOppbevaring, OPPBEVARINGER, storForbokstav, type Avdeling, type Oppbevaring } from '@mealmate/schemas'
import { useLeggInnLagervareMutation } from '@/features/matlager/matlagerApi'
import { useVarelinje } from '@/features/butikkvarer/useVarelinje'
import { VarelinjeTolkning } from '@/components/butikkvarer/Varelinje'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Input } from '@/components/ui/Input'

/**
 * Put something in the matlager: one line like on the handleliste ("2 pakker kjøttdeig", "ris"),
 * where it's kept, and an optional best før date. The oppbevaring is suggested from the butikkvare's
 * avdeling (frys → fryser, …) until you pick one.
 */
export default function LeggInnLagervare() {
  const [tekst, setTekst] = useState('')
  const [avdeling, setAvdeling] = useState<Avdeling | null>(null)
  const [valgtOppbevaring, setValgtOppbevaring] = useState<Oppbevaring | null>(null)
  const [bestFør, setBestFør] = useState('')
  const { tolket, treff } = useVarelinje(tekst)
  const [leggInn, { isLoading }] = useLeggInnLagervareMutation()

  const oppbevaring = valgtOppbevaring ?? foreslåOppbevaring(treff?.avdeling ?? avdeling)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!tolket.navn) return
    await leggInn({
      butikkvareNavn: treff?.navn ?? storForbokstav(tolket.navn),
      avdeling: treff ? null : avdeling,
      oppbevaring,
      mengde: tolket.mengde,
      enhet: tolket.enhet,
      bestFør: bestFør || null,
    }).unwrap()
    setTekst('')
    setAvdeling(null)
    setValgtOppbevaring(null)
    setBestFør('')
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5">
      <div className="flex gap-2">
        <Input
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          placeholder="Legg inn, f.eks. «2 pakker kjøttdeig»"
          aria-label="Legg inn i matlageret"
          autoComplete="off"
          className="flex-1"
        />
        <Button type="submit" variant="primary" size="icon" disabled={isLoading || !tolket.navn} aria-label="Legg inn" className="size-12">
          <Plus size={20} />
        </Button>
      </div>
      <VarelinjeTolkning tekst={tekst} setTekst={setTekst} avdeling={avdeling} setAvdeling={setAvdeling} />

      {tolket.navn && (
        <>
          <div role="group" aria-label="Oppbevaring" className="flex flex-wrap gap-1.5">
            {OPPBEVARINGER.map((o) => (
              <Chip key={o} selected={o === oppbevaring} onClick={() => setValgtOppbevaring(o)} className="h-10">
                {o}
              </Chip>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Best før
            <Input type="date" value={bestFør} onChange={(e) => setBestFør(e.target.value)} className="h-10 w-auto" />
            <span className="text-xs">(valgfritt)</span>
          </label>
        </>
      )}
    </form>
  )
}
