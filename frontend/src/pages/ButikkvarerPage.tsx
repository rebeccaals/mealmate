import { useMemo, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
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
import { useGetHandlelisteQuery, useSetAvdelingsrekkefølgeMutation } from '@/features/handleliste/handlelisteApi'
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
      className={cn('h-10 w-auto pl-3 pr-9 text-sm', className)}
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

// What screen readers say while an avdeling is moved with the keyboard
const kunngjøringer: Announcements = {
  onDragStart: ({ active }) => `Tok tak i ${AVDELINGSNAVN[active.id as Avdeling]}.`,
  onDragOver: ({ active, over }) =>
    over ? `${AVDELINGSNAVN[active.id as Avdeling]} er over ${AVDELINGSNAVN[over.id as Avdeling]}.` : '',
  onDragEnd: ({ active, over }) =>
    over ? `${AVDELINGSNAVN[active.id as Avdeling]} ble flyttet til der ${AVDELINGSNAVN[over.id as Avdeling]} var.` : '',
  onDragCancel: ({ active }) => `Flyttingen av ${AVDELINGSNAVN[active.id as Avdeling]} ble avbrutt.`,
}

// One avdeling's box. Grab the handle (⋮⋮) to drag it somewhere else; the box you're over gets
// a light blue outline. With the keyboard: Space to pick up, arrow keys to move, Space to drop.
function FlyttbarAvdeling({ avdeling, antall, children }: { avdeling: Avdeling; antall: number; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging, isOver } = useSortable({ id: avdeling })

  return (
    <div ref={setNodeRef} className="mb-3 break-inside-avoid md:mb-4">
      <Card className={cn('px-4 pt-2 pb-1.5 transition-[opacity,box-shadow]', isDragging && 'opacity-35', isOver && !isDragging && 'ring-2 ring-primary')}>
        <div className="flex items-center gap-1">
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Flytt ${AVDELINGSNAVN[avdeling]}`}
            className="-ml-2.5 flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground active:cursor-grabbing"
          >
            <GripVertical size={18} aria-hidden />
          </button>
          <h2 className="flex-1 text-lg font-extrabold">{AVDELINGSNAVN[avdeling]}</h2>
          <span className="text-xs font-semibold text-muted-foreground">
            {antall} {antall === 1 ? 'vare' : 'varer'}
          </span>
        </div>
        <ul>{children}</ul>
      </Card>
    </div>
  )
}

export default function ButikkvarerPage() {
  const { data: butikkvarer = [], isLoading } = useGetButikkvarerQuery()
  const [create, { isLoading: oppretter }] = useCreateButikkvarerMutation()
  const [søk, setSøk] = useState('')
  const [nye, setNye] = useState('')
  const [nyAvdeling, setNyAvdeling] = useState<Avdeling>('Annet')
  const [melding, setMelding] = useState('')

  // The household's avdeling order — the same one the handleliste uses. Moving a box here changes it there too
  const { data: handleliste } = useGetHandlelisteQuery()
  const [lagreRekkefølge] = useSetAvdelingsrekkefølgeMutation()
  const rekkefølge = handleliste?.avdelingsrekkefølge ?? AVDELINGER
  const [flyttes, setFlyttes] = useState<Avdeling | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const gruppert = useMemo(() => {
    const s = normaliserNavn(søk)
    const treff = butikkvarer.filter((b) => !s || normaliserNavn(b.navn).includes(s))
    return rekkefølge
      .map((avdeling) => ({ avdeling, varer: treff.filter((b) => b.avdeling === avdeling) }))
      .filter((g) => g.varer.length > 0)
  }, [butikkvarer, søk, rekkefølge])

  // Move the dragged avdeling to where the one it was dropped on is, in the full order
  // (which also has avdelinger without butikkvarer, not shown here)
  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setFlyttes(null)
    if (!over || active.id === over.id) return
    const fra = rekkefølge.indexOf(active.id as Avdeling)
    const til = rekkefølge.indexOf(over.id as Avdeling)
    if (fra < 0 || til < 0) return
    lagreRekkefølge(arrayMove([...rekkefølge], fra, til))
  }

  const handleLeggTil = async () => {
    const navn = delIngredienslinjer(nye)
    if (navn.length === 0) return
    const opprettet = await create({ navn, avdeling: nyAvdeling }).unwrap()
    const fantes = navn.length - opprettet.length
    setMelding(`La til ${opprettet.length}${fantes > 0 ? ` (${fantes} fantes fra før)` : ''}.`)
    setNye('')
  }

  return (
    <div className="mx-auto md:max-w-4xl">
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

      {gruppert.length > 1 && (
        <p className="mb-3 text-sm text-muted-foreground">
          Dra i ⋮⋮ for å flytte en avdeling. Rekkefølgen er den samme som i handlelisten – sett den slik butikken deres er.
        </p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        accessibility={{
          announcements: kunngjøringer,
          screenReaderInstructions: {
            draggable: 'Trykk mellomrom for å ta tak i avdelingen, bruk piltastene for å flytte den, og trykk mellomrom igjen for å slippe. Escape avbryter.',
          },
        }}
        onDragStart={({ active }) => setFlyttes(active.id as Avdeling)}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setFlyttes(null)}
      >
        {/* The boxes keep their place while you drag (no shuffling); the order changes when you drop */}
        <SortableContext items={gruppert.map((g) => g.avdeling)} strategy={() => null}>
          {/* Columns, newspaper style: boxes stack without gaps, reading down each column */}
          <div className="md:columns-[22rem] md:gap-4">
            {gruppert.map(({ avdeling, varer }) => (
              <FlyttbarAvdeling key={avdeling} avdeling={avdeling} antall={varer.length}>
                {varer.map((b) => (
                  // key includes the name so the row's local state resets after a rename or merge
                  <ButikkvareRad key={`${b.id}-${b.navn}`} butikkvare={b} alle={butikkvarer} />
                ))}
              </FlyttbarAvdeling>
            ))}
          </div>
        </SortableContext>
        <DragOverlay>
          {flyttes && (
            <Card className="flex items-center gap-2 bg-panel px-4 py-3 shadow-[0_10px_30px_rgba(10,12,40,0.5)] ring-2 ring-primary">
              <GripVertical size={18} className="text-muted-foreground" aria-hidden />
              <span className="text-lg font-extrabold">{AVDELINGSNAVN[flyttes]}</span>
            </Card>
          )}
        </DragOverlay>
      </DndContext>
    </div>
  )
}
