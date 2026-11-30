import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import {
  AVDELINGER,
  AVDELINGSNAVN,
  delIngredienslinjer,
  normaliserNavn,
  type Avdeling,
  type Butikkvare,
} from '@mealmate/schemas'
import {
  useGetButikkvarerQuery,
  useCreateButikkvarerMutation,
  useUpdateButikkvareMutation,
  useDeleteButikkvareMutation,
  useSlåSammenButikkvarerMutation,
} from '@/features/butikkvarer/butikkvarerApi'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, SearchInput, Select, Textarea } from '@/components/ui/Input'
import { SkeletonList } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

// The API sends a plain-text reason with 409 Conflict (e.g. "name already exists")
function feilmelding(error: unknown, fallback: string): string {
  const data = (error as { data?: unknown })?.data
  return typeof data === 'string' ? data : fallback
}

function AvdelingVelger({ value, onChange, disabled, className }: { value: Avdeling; onChange: (a: Avdeling) => void; disabled?: boolean; className?: string }) {
  return (
    <Select
      value={value}
      onChange={(e) => onChange(e.target.value as Avdeling)}
      disabled={disabled}
      aria-label="Avdeling"
      className={cn('h-10 w-auto px-3 text-sm', className)}
    >
      {AVDELINGER.map((a) => (
        <option key={a} value={a}>{AVDELINGSNAVN[a]}</option>
      ))}
    </Select>
  )
}

// One butikkvare. Avdeling can be changed straight away (the most common job after the migration
// put everything in "Annet"); rename, merge and delete are behind the expand arrow.
function ButikkvareRad({ butikkvare, alle }: { butikkvare: Butikkvare; alle: Butikkvare[] }) {
  const [åpen, setÅpen] = useState(false)
  const [navn, setNavn] = useState(butikkvare.navn)
  const [målId, setMålId] = useState('')
  const [feil, setFeil] = useState('')
  const [update, { isLoading: lagrer }] = useUpdateButikkvareMutation()
  const [slett, { isLoading: sletter }] = useDeleteButikkvareMutation()
  const [slåSammen, { isLoading: slårSammen }] = useSlåSammenButikkvarerMutation()

  const lagre = async (endring: { navn?: string; avdeling?: Avdeling }) => {
    setFeil('')
    try {
      await update({ id: butikkvare.id, body: { navn: butikkvare.navn, avdeling: butikkvare.avdeling, ...endring } }).unwrap()
    } catch (e) {
      setFeil(feilmelding(e, 'Klarte ikke å lagre'))
    }
  }

  const handleSlåSammen = async () => {
    const mål = alle.find((b) => b.id === målId)
    if (!mål || !confirm(`Slå sammen «${butikkvare.navn}» med «${mål.navn}»? Oppskriftene som bruker «${butikkvare.navn}» får «${mål.navn}» i stedet.`)) return
    await slåSammen({ id: butikkvare.id, målId }).unwrap()
  }

  const handleSlett = async () => {
    if (!confirm(`Slette «${butikkvare.navn}»?`)) return
    try {
      await slett(butikkvare.id).unwrap()
    } catch (e) {
      setFeil(feilmelding(e, 'Klarte ikke å slette'))
    }
  }

  return (
    <li className="border-b py-2 last:border-b-0">
      <div className="flex items-center gap-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{butikkvare.navn}</span>
          {butikkvare.antallOppskrifter > 0 && (
            <span className="text-xs text-muted-foreground">
              {butikkvare.antallOppskrifter} {butikkvare.antallOppskrifter === 1 ? 'oppskrift' : 'oppskrifter'}
            </span>
          )}
        </span>
        <AvdelingVelger value={butikkvare.avdeling} onChange={(avdeling) => lagre({ avdeling })} disabled={lagrer} />
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setÅpen((v) => !v)}
          aria-expanded={åpen}
          aria-label={åpen ? `Lukk valg for ${butikkvare.navn}` : `Flere valg for ${butikkvare.navn}`}
          className="-mr-2 text-muted-foreground"
        >
          {åpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </Button>
      </div>

      {åpen && (
        <div className="mt-2 mb-1 flex flex-col gap-2.5 rounded-2xl bg-white/6 p-3">
          <div className="flex gap-2">
            <Input value={navn} onChange={(e) => setNavn(e.target.value)} aria-label="Navn" className="h-11 flex-1" />
            <Button onClick={() => lagre({ navn })} disabled={lagrer || !navn.trim() || navn === butikkvare.navn}>
              Gi nytt navn
            </Button>
          </div>

          <div className="flex gap-2">
            <Select value={målId} onChange={(e) => setMålId(e.target.value)} aria-label="Slå sammen med" className="h-11 flex-1">
              <option value="">Slå sammen med…</option>
              {alle.filter((b) => b.id !== butikkvare.id).map((b) => (
                <option key={b.id} value={b.id}>{b.navn}</option>
              ))}
            </Select>
            <Button onClick={handleSlåSammen} disabled={!målId || slårSammen}>
              Slå sammen
            </Button>
          </div>

          {butikkvare.antallOppskrifter === 0 ? (
            <Button variant="destructive" onClick={handleSlett} disabled={sletter} className="self-start">
              Slett
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">Brukes i oppskrifter, så den kan ikke slettes – slå den sammen med en annen i stedet.</p>
          )}
        </div>
      )}

      {feil && <p className="mt-1 text-xs text-destructive">{feil}</p>}
    </li>
  )
}

export default function ButikkvarerPage() {
  const { data: butikkvarer = [], isLoading } = useGetButikkvarerQuery()
  const [create, { isLoading: oppretter }] = useCreateButikkvarerMutation()
  const [søk, setSøk] = useState('')
  const [nye, setNye] = useState('')
  const [nyAvdeling, setNyAvdeling] = useState<Avdeling>('Annet')
  const [melding, setMelding] = useState('')

  const gruppert = useMemo(() => {
    const s = normaliserNavn(søk)
    const treff = butikkvarer.filter((b) => !s || normaliserNavn(b.navn).includes(s))
    return AVDELINGER
      .map((avdeling) => ({ avdeling, varer: treff.filter((b) => b.avdeling === avdeling) }))
      .filter((g) => g.varer.length > 0)
  }, [butikkvarer, søk])

  const handleLeggTil = async () => {
    const navn = delIngredienslinjer(nye)
    if (navn.length === 0) return
    const opprettet = await create({ navn, avdeling: nyAvdeling }).unwrap()
    const fantes = navn.length - opprettet.length
    setMelding(`La til ${opprettet.length}${fantes > 0 ? ` (${fantes} fantes fra før)` : ''}.`)
    setNye('')
  }

  return (
    <div>
      <PageHeader title="Butikkvarer">
        <SearchInput
          value={søk}
          onChange={(e) => setSøk(e.target.value)}
          placeholder="Søk i butikkvarer"
          aria-label="Søk i butikkvarer"
          className="bg-white/10 md:max-w-sm"
        />
      </PageHeader>

      {/* Legg til flere, one per line */}
      <Card className="mb-5 flex flex-col gap-2.5 p-3.5 md:max-w-xl">
        <Textarea
          value={nye}
          onChange={(e) => { setNye(e.target.value); setMelding('') }}
          rows={3}
          placeholder={'Legg til varer, én per linje\nDopapir\nOppvasktabletter'}
          aria-label="Nye butikkvarer, én per linje"
          className="resize-y"
        />
        <div className="flex flex-wrap items-center gap-2">
          <AvdelingVelger value={nyAvdeling} onChange={setNyAvdeling} className="h-11" />
          <Button variant="primary" onClick={handleLeggTil} disabled={oppretter || !nye.trim()}>
            Legg til
          </Button>
          {melding && <span className="text-sm text-muted-foreground">{melding}</span>}
        </div>
      </Card>

      {isLoading && <SkeletonList rows={6} />}
      {!isLoading && butikkvarer.length === 0 && (
        <p className="mt-8 text-center text-muted-foreground">
          Ingen butikkvarer ennå. De opprettes av seg selv når dere skriver oppskrifter.
        </p>
      )}

      <div className="grid items-start gap-3 md:grid-cols-[repeat(auto-fill,minmax(380px,1fr))] md:gap-4">
        {gruppert.map(({ avdeling, varer }) => (
          <Card key={avdeling} className="px-4 pt-3.5 pb-1.5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-lg font-extrabold">{AVDELINGSNAVN[avdeling]}</h2>
              <span className="text-xs font-semibold text-muted-foreground">
                {varer.length} {varer.length === 1 ? 'vare' : 'varer'}
              </span>
            </div>
            <ul>
              {varer.map((b) => (
                // key includes the name so the row's local state resets after a rename or merge
                <ButikkvareRad key={`${b.id}-${b.navn}`} butikkvare={b} alle={butikkvarer} />
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  )
}
