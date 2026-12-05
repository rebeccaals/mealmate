import { useState, type FormEvent } from 'react'
import { ENHETER, OPPBEVARINGER, type Enhet, type Lagervare, type Oppbevaring } from '@mealmate/schemas'
import { useEndreLagervareMutation, useFjernLagervareMutation } from '@/features/matlager/matlagerApi'
import { lagtInnTekst } from '@/lib/matlager'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Input, Select } from '@/components/ui/Input'

/**
 * Edit a lagervare (in a Sheet): move it, change the amount or best før, or "Brukt opp". The butikkvare
 * itself can't be changed — put in the right one instead. Moving keeps "lagt inn".
 */
export default function EndreLagervare({ lagervare, onFerdig }: { lagervare: Lagervare; onFerdig: () => void }) {
  const [oppbevaring, setOppbevaring] = useState<Oppbevaring>(lagervare.oppbevaring)
  const [mengde, setMengde] = useState(lagervare.mengde?.toString() ?? '')
  const [enhet, setEnhet] = useState<Enhet>(lagervare.enhet ?? 'stk')
  const [bestFør, setBestFør] = useState(lagervare.bestFør ?? '')
  const [endre, { isLoading: lagrer }] = useEndreLagervareMutation()
  const [fjern, { isLoading: fjerner }] = useFjernLagervareMutation()

  const tall = mengde.trim() === '' ? null : Number(mengde.replace(',', '.'))
  const ugyldig = tall !== null && !(tall > 0)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (ugyldig) return
    await endre({
      id: lagervare.id,
      oppbevaring,
      mengde: tall,
      enhet: tall === null ? null : enhet,
      bestFør: bestFør || null,
    }).unwrap()
    onFerdig()
  }

  const bruktOpp = async () => {
    await fjern(lagervare.id).unwrap()
    onFerdig()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <p className="text-sm text-muted-foreground">{storForbokstavSetning(lagtInnTekst(lagervare.lagtInn))}</p>

      <div role="group" aria-label="Oppbevaring" className="flex flex-wrap gap-1.5">
        {OPPBEVARINGER.map((o) => (
          <Chip key={o} selected={o === oppbevaring} onClick={() => setOppbevaring(o)} className="h-10">
            {o}
          </Chip>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Mengde (valgfritt)</span>
        <div className="flex gap-2">
          <Input
            inputMode="decimal"
            value={mengde}
            onChange={(e) => setMengde(e.target.value)}
            aria-label="Mengde"
            aria-invalid={ugyldig}
            placeholder="f.eks. 400"
            className="w-32"
          />
          <Select value={enhet} onChange={(e) => setEnhet(e.target.value as Enhet)} aria-label="Enhet" className="w-28" disabled={tall === null}>
            {ENHETER.map((e) => <option key={e} value={e}>{e}</option>)}
          </Select>
        </div>
        {ugyldig && <span className="text-sm text-destructive">Mengden må være et tall større enn 0.</span>}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Best før (valgfritt)</span>
        <Input type="date" value={bestFør} onChange={(e) => setBestFør(e.target.value)} className="w-auto self-start" />
      </label>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={lagrer || ugyldig}>Lagre</Button>
        <Button variant="destructive" onClick={bruktOpp} disabled={fjerner}>Brukt opp</Button>
      </div>
    </form>
  )
}

function storForbokstavSetning(tekst: string): string {
  return tekst.charAt(0).toUpperCase() + tekst.slice(1)
}
