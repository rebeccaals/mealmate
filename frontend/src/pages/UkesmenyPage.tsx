import { useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, RotateCcw, ShoppingCart, Trash2 } from 'lucide-react'
import { harAvvik, MÅLTIDSTYPER, type DayOfWeek, type Måltidstype, type MåltidResponse } from '@mealmate/schemas'
import { useFjernMåltiderMutation, useGetUkesmenyQuery } from '@/features/ukesmeny/ukesmenyApi'
import {
  useGetHandlelisteQuery,
  useLeggTilMåltiderMutation,
  useLeggTilMåltiderPåNyttMutation,
} from '@/features/handleliste/handlelisteApi'
import { useGetOppskrifterQuery } from '@/features/oppskrifter/oppskrifterApi'
import { useGetKategorierQuery } from '@/features/kategorier/kategorierApi'
import { useKategoriFarge } from '@/features/kategorier/useKategoriFarge'
import { DAGNAVN } from '@/lib/dager'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { Fargestripe } from '@/components/ukesmeny/Fargestripe'
import { MåltidKort } from '@/components/ukesmeny/MåltidKort'
import MåltidPanel from '@/components/ukesmeny/MåltidPanel'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tag } from '@/components/ui/Chip'
import { Sheet } from '@/components/ui/Sheet'
import { SkeletonList } from '@/components/ui/Skeleton'
import { cardVariants } from '@/components/ui/variants'

const DAGER: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function getMandagIUken(dato: Date): Date {
  const d = new Date(dato)
  const dag = d.getDay()
  const diff = dag === 0 ? -6 : 1 - dag
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function formatUkestart(dato: Date): string {
  const year = dato.getFullYear()
  const month = String(dato.getMonth() + 1).padStart(2, '0')
  const day = String(dato.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function leggTilDager(dato: Date, dager: number): Date {
  const d = new Date(dato)
  d.setDate(d.getDate() + dager)
  return d
}

/** "23.–29. november", or "30. nov. – 6. des." across months */
function formatUkeLabel(mandag: Date): string {
  const søndag = leggTilDager(mandag, 6)
  if (mandag.getMonth() === søndag.getMonth()) {
    return `${mandag.getDate()}.–${søndag.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}`
  }
  const kort: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
  return `${mandag.toLocaleDateString('nb-NO', kort)} – ${søndag.toLocaleDateString('nb-NO', kort)}`
}

/** Index (0 = Monday) of today if `mandag` is this week's Monday, otherwise null */
function dagensIndeks(mandag: Date): number | null {
  const iDag = new Date()
  if (formatUkestart(getMandagIUken(iDag)) !== formatUkestart(mandag)) return null
  return (iDag.getDay() + 6) % 7
}

type ValgtMåltid = { dag: DayOfWeek; måltidstype: Måltidstype }

/**
 * "Legg uken i handlelisten". It only adds måltider that have oppskrifter and aren't in the
 * handleliste yet — so when there's nothing to add it says why, instead of just greying out.
 */
function LeggUkenKnapp({ antall, harOppskrifter, leggerTil, onClick, onPåNytt, className, size = 'md' }: {
  antall: number
  harOppskrifter: boolean
  leggerTil: boolean
  onClick: () => void
  /** Phone only: "Legg til på nytt" under the status. On a wide screen it sits on the legend's line instead */
  onPåNytt?: () => void
  className?: string
  size?: 'md' | 'lg'
}) {
  if (antall === 0 && harOppskrifter) {
    return (
      <div className={cn('flex flex-col items-stretch gap-0.5', className)}>
        <span
          role="status"
          className={cn(
            'inline-flex items-center justify-center gap-2 rounded-full bg-primary/15 px-5 font-bold text-primary',
            size === 'lg' ? 'h-[3.25rem]' : 'h-11 text-sm',
          )}
        >
          <Check size={18} aria-hidden />
          Uken er i handlelisten
        </span>
        {onPåNytt && <LeggTilPåNyttKnapp onClick={onPåNytt} disabled={leggerTil} />}
      </div>
    )
  }
  return (
    <div className={cn('flex flex-col items-center gap-1', className)}>
      <Button variant="primary" size={size} onClick={onClick} disabled={leggerTil || antall === 0} className="w-full">
        <ShoppingCart size={size === 'lg' ? 20 : 18} aria-hidden />
        Legg uken i handlelisten
      </Button>
      {antall === 0 && <span className="text-xs text-muted-foreground">Ingen oppskrifter å legge til denne uken</span>}
    </div>
  )
}

// Puts the week in the handleliste again after its varer were deleted by hand
function LeggTilPåNyttKnapp({ onClick, disabled, className }: { onClick: () => void; disabled: boolean; className?: string }) {
  return (
    <Button variant="ghost" onClick={onClick} disabled={disabled} className={cn('px-3 text-sm text-muted-foreground', className)}>
      <RotateCcw size={14} aria-hidden />
      Legg til på nytt
    </Button>
  )
}

export default function UkesmenyPage() {
  const [ukeMandag, setUkeMandag] = useState(() => getMandagIUken(new Date()))
  // The day shown on a phone (0 = Monday). Starts on today
  const [visDag, setVisDag] = useState(() => dagensIndeks(getMandagIUken(new Date())) ?? 0)
  const [valgt, setValgt] = useState<ValgtMåltid | null>(null)
  // "+ Måltid" first asks which måltidstype; this is the day it was pressed for
  const [velgTypeFor, setVelgTypeFor] = useState<DayOfWeek | null>(null)
  // "Rediger": tapping a måltid ticks it instead of opening it, and the ticked ones can be removed
  const [redigerer, setRedigerer] = useState(false)
  const [valgteIder, setValgteIder] = useState<Set<string>>(new Set())
  const [fjernMåltider, { isLoading: fjerner, isError: fjerningFeilet, reset: nullstillFjerning }] = useFjernMåltiderMutation()

  const ukestart = formatUkestart(ukeMandag)
  const iDag = dagensIndeks(ukeMandag)
  const { data: ukesmeny, isLoading } = useGetUkesmenyQuery(ukestart)
  const { data: oppskrifter = [] } = useGetOppskrifterQuery()
  const { data: kategorier = [] } = useGetKategorierQuery()
  const { data: handleliste } = useGetHandlelisteQuery()
  const [leggTilMåltider, { isLoading: leggerTilNye }] = useLeggTilMåltiderMutation()
  const [leggTilPåNytt, { isLoading: leggerTilPåNytt }] = useLeggTilMåltiderPåNyttMutation()
  const leggerTil = leggerTilNye || leggerTilPåNytt
  const kategoriFarge = useKategoriFarge()

  // Måltider with an avkrysset vare whose need has changed since it was bought
  const måltiderMedAvvik = useMemo(() => {
    const ider = new Set<string>()
    handleliste?.varer.filter(harAvvik).forEach((v) => v.kilder.forEach((k) => k.måltidId && ider.add(k.måltidId)))
    return ider
  }, [handleliste])

  const måltidMap = useMemo(() => {
    const map = new Map<string, MåltidResponse>()
    ukesmeny?.måltider.forEach((m) => map.set(`${m.dag}-${m.måltidstype}`, m))
    return map
  }, [ukesmeny?.måltider])
  const måltidFor = (dag: DayOfWeek, type: Måltidstype) => måltidMap.get(`${dag}-${type}`)

  // A måltid's colour: its first kategori (how it's made). Without one it's faint
  const fargeFor = (m: MåltidResponse): string | null =>
    m.kategorier[0] ? kategoriFarge(m.kategorier[0].id).className : null

  const antall = ukesmeny?.måltider.length ?? 0
  const antallTekst = `${antall} ${antall === 1 ? 'måltid' : 'måltider'} planlagt`
  const forklaring = kategorier.map((k) => ({ navn: k.navn, className: kategoriFarge(k.id).className }))

  // What "Legg i handlelisten" adds: måltider with oppskrifter that aren't added yet
  const kanLeggesTil = (m: MåltidResponse) => m.oppskrifter.length > 0 && !m.iHandlelisten
  const åLeggeTilUke = (ukesmeny?.måltider ?? []).filter(kanLeggesTil)
  const harOppskrifter = (ukesmeny?.måltider ?? []).some((m) => m.oppskrifter.length > 0)
  const dag = DAGER[visDag]
  const åLeggeTilDag = åLeggeTilUke.filter((m) => m.dag === dag)

  const flyttUke = (dager: number) => {
    const ny = leggTilDager(ukeMandag, dager)
    setUkeMandag(ny)
    setVisDag(dagensIndeks(ny) ?? 0)
    setValgteIder(new Set())
  }

  const veksleValgt = (id: string) =>
    setValgteIder((forrige) => {
      const neste = new Set(forrige)
      if (neste.has(id)) neste.delete(id)
      else neste.add(id)
      return neste
    })
  const alleValgt = antall > 0 && valgteIder.size === antall
  const avsluttRedigering = () => {
    setRedigerer(false)
    setValgteIder(new Set())
    nullstillFjerning()
  }
  const fjernValgte = async () => {
    const n = valgteIder.size
    const tekst = n === 1 ? 'dette måltidet' : `disse ${n} måltidene`
    if (!confirm(`Fjerne ${tekst} fra ukesmenyen? Det som er lagt i handlelisten fra dem, fjernes også.`)) return
    // A failure is shown in the bar (isError) instead of nothing happening
    const svar = await fjernMåltider({ ukestart, måltidIder: [...valgteIder] })
    if ('error' in svar) return
    if (n === antall) avsluttRedigering()
    else setValgteIder(new Set())
  }

  // A måltid card: opens the måltid, or while editing ticks it
  const kortKlikk = (m: MåltidResponse) => (redigerer ? veksleValgt(m.id) : åpneMåltid(m.dag, m.måltidstype))

  const åpneMåltid = (d: DayOfWeek, måltidstype: Måltidstype) => {
    setVelgTypeFor(null)
    setValgt({ dag: d, måltidstype })
  }

  const legg = async (måltider: MåltidResponse[]) => {
    await leggTilMåltider(måltider.map((m) => m.id)).unwrap()
  }
  // Every måltid with oppskrifter this week, also the ones already marked as added
  const påNytt = () =>
    leggTilPåNytt((ukesmeny?.måltider ?? []).filter((m) => m.oppskrifter.length > 0).map((m) => m.id))

  const valgtMåltid = valgt ? måltidFor(valgt.dag, valgt.måltidstype) : undefined
  const dagDato = (i: number) => leggTilDager(ukeMandag, i)

  return (
    <div>
      <PageHeader
        title="Ukesmeny"
        actions={
          <>
            <Button size="icon" onClick={() => flyttUke(-7)} aria-label="Forrige uke">
              <ChevronLeft size={20} />
            </Button>
            <span className="hidden min-w-40 text-center font-bold md:inline">{formatUkeLabel(ukeMandag)}</span>
            <Button size="icon" onClick={() => flyttUke(7)} aria-label="Neste uke">
              <ChevronRight size={20} />
            </Button>
            {redigerer ? (
              <Button variant="primary" onClick={avsluttRedigering} className="ml-2">
                Ferdig
              </Button>
            ) : (
              <>
                <Button onClick={() => setRedigerer(true)} disabled={antall === 0} className="ml-2 pl-4">
                  <Pencil size={16} aria-hidden /> Rediger
                </Button>
                <LeggUkenKnapp
                  antall={åLeggeTilUke.length}
                  harOppskrifter={harOppskrifter}
                  leggerTil={leggerTil}
                  onClick={() => legg(åLeggeTilUke)}
                  className="hidden md:inline-flex"
                />
              </>
            )}
          </>
        }
      >
        {/* Phone: colour strip for the whole week */}
        <div className="md:hidden">
          <Fargestripe
            ukeLabel={formatUkeLabel(ukeMandag)}
            antallTekst={antallTekst}
            forklaring={forklaring}
            dager={DAGER.map((d) => ({
              kort: DAGNAVN[d].slice(0, 2),
              streker: MÅLTIDSTYPER.map((t) => {
                const m = måltidFor(d, t)
                return m ? fargeFor(m) : null
              }),
            }))}
          />
        </div>
        {/* Wide screen: the colour legend (the count sits under the week grid), and "Legg til på nytt"
            on the right when the whole week is in the handleliste */}
        <div className="hidden items-center justify-between gap-4 md:flex">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-primary">
            {forklaring.map((f) => (
              <span key={f.navn} className="flex items-center gap-1.5">
                <span aria-hidden className={cn('size-2.5 rounded-[3px]', f.className)} />
                {f.navn}
              </span>
            ))}
          </div>
          {åLeggeTilUke.length === 0 && harOppskrifter && (
            <LeggTilPåNyttKnapp onClick={påNytt} disabled={leggerTil} className="-my-2 -mr-3 shrink-0" />
          )}
        </div>
      </PageHeader>

      {/* Editing: what to do, how many are ticked, and the actions. The ticks cover the whole week, also
          the days not shown on a phone */}
      {redigerer && (
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 pr-2 pl-4">
          <span className="text-sm">
            {valgteIder.size === 0
              ? 'Trykk på måltidene du vil fjerne.'
              : <><span className="font-bold">{valgteIder.size} valgt</span> i uken</>}
          </span>
          <span className="flex items-center gap-1">
            <Button
              variant="ghost"
              onClick={() => setValgteIder(alleValgt ? new Set() : new Set(ukesmeny?.måltider.map((m) => m.id)))}
              disabled={antall === 0}
            >
              {alleValgt ? 'Fjern markeringen' : 'Velg alle'}
            </Button>
            <Button variant="destructive" onClick={fjernValgte} disabled={fjerner || valgteIder.size === 0}>
              <Trash2 size={16} aria-hidden />
              Fjern{valgteIder.size > 0 && ` (${valgteIder.size})`}
            </Button>
          </span>
          {fjerningFeilet && (
            <p role="alert" className="w-full text-sm text-destructive">
              Klarte ikke å fjerne måltidene. Prøv igjen.
            </p>
          )}
        </Card>
      )}

      {isLoading ? (
        <SkeletonList rows={4} />
      ) : (
        <>
          {/* ---------- Phone: one day at a time ---------- */}
          <div className="flex flex-col gap-4 md:hidden">
            <div className="grid grid-cols-7 gap-1.5">
              {DAGER.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setVisDag(i)}
                  aria-pressed={visDag === i}
                  aria-label={`${DAGNAVN[d]} ${dagDato(i).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}`}
                  className={cn(
                    'flex h-15 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl transition-colors',
                    visDag === i
                      ? 'bg-primary text-primary-foreground'
                      : cn('bg-card text-foreground hover:bg-white/12', iDag === i && 'ring-[1.5px] ring-primary ring-inset'),
                  )}
                >
                  <span className="text-xs font-semibold">{DAGNAVN[d].slice(0, 2)}</span>
                  <span className="font-display text-[19px] leading-none font-extrabold">{dagDato(i).getDate()}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5 px-1">
              <h2 className="text-[1.375rem] font-extrabold">
                {DAGNAVN[dag]} {dagDato(visDag).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}
              </h2>
              {iDag === visDag && <Tag className="bg-primary text-primary-foreground">I dag</Tag>}
            </div>

            <div className="flex flex-col gap-2.5">
              {MÅLTIDSTYPER.map((t) => {
                const m = måltidFor(dag, t)
                return (
                  m && (
                    <MåltidKort
                      key={t}
                      måltid={m}
                      fargeClassName={fargeFor(m)}
                      avvik={måltiderMedAvvik.has(m.id)}
                      onClick={() => kortKlikk(m)}
                      valgt={redigerer ? valgteIder.has(m.id) : undefined}
                    />
                  )
                )
              })}
              {!MÅLTIDSTYPER.some((t) => måltidFor(dag, t)) && (
                <p className="px-1 text-muted-foreground">Ingenting planlagt ennå.</p>
              )}
              {!redigerer && (
                <Button onClick={() => setVelgTypeFor(dag)} className="self-start pl-3.5">
                  <Plus size={16} aria-hidden />
                  Måltid
                </Button>
              )}
            </div>

            <div className={cn('flex flex-col gap-2 pt-2', redigerer && 'hidden')}>
              <LeggUkenKnapp
                size="lg"
                antall={åLeggeTilUke.length}
                harOppskrifter={harOppskrifter}
                leggerTil={leggerTil}
                onClick={() => legg(åLeggeTilUke)}
                onPåNytt={påNytt}
              />
              {åLeggeTilDag.length > 0 && åLeggeTilDag.length < åLeggeTilUke.length && (
                <Button variant="ghost" onClick={() => legg(åLeggeTilDag)} disabled={leggerTil} className="text-primary">
                  Bare {DAGNAVN[dag].toLowerCase()}
                </Button>
              )}
            </div>
          </div>

          {/* ---------- Wide screen: the whole week ---------- */}
          <div className="hidden overflow-x-auto pb-1 md:block">
            <div className="grid grid-cols-[repeat(7,minmax(148px,1fr))] gap-3">
              {DAGER.map((d, i) => (
                <div
                  key={d}
                  className={cn(
                    'flex flex-col gap-2 rounded-[22px] border-[1.5px] p-2.5',
                    iDag === i ? 'border-primary/60 bg-primary/12' : 'border-transparent bg-white/4',
                  )}
                >
                  <div className="flex items-baseline justify-between px-1 pt-0.5 pb-1">
                    <span className="font-display text-[17px] font-extrabold">{DAGNAVN[d]}</span>
                    <span
                      className={cn(
                        'flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-[13px] font-bold',
                        iDag === i ? 'bg-primary text-primary-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {dagDato(i).getDate()}.
                    </span>
                  </div>
                  {MÅLTIDSTYPER.map((t) => {
                    const m = måltidFor(d, t)
                    return m ? (
                      <MåltidKort
                        key={t}
                        måltid={m}
                        fargeClassName={fargeFor(m)}
                        avvik={måltiderMedAvvik.has(m.id)}
                        onClick={() => kortKlikk(m)}
                        kompakt
                        valgt={redigerer ? valgteIder.has(m.id) : undefined}
                      />
                    ) : (
                      <button
                        key={t}
                        type="button"
                        onClick={() => åpneMåltid(d, t)}
                        disabled={redigerer}
                        aria-label={`Legg til ${t.toLowerCase()} ${DAGNAVN[d].toLowerCase()}`}
                        className="flex min-h-[104px] cursor-pointer disabled:pointer-events-none disabled:opacity-30 flex-col justify-start gap-1 rounded-2xl border-[1.5px] border-dashed border-primary/28 p-2.5 text-left text-muted-foreground transition-colors hover:border-primary/60 hover:bg-white/6"
                      >
                        <span className="text-[10px] font-bold tracking-[0.06em] uppercase">{t}</span>
                        <span className="flex items-center gap-1 text-[13px] font-semibold text-primary">
                          <Plus size={14} aria-hidden /> Legg til
                        </span>
                      </button>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
          <p className="mt-3 hidden text-sm font-bold md:block">{antallTekst}</p>
        </>
      )}

      {/* Choose måltidstype (phone, after "+ Måltid") */}
      <Sheet
        open={velgTypeFor !== null}
        onClose={() => setVelgTypeFor(null)}
        title={`Legg til måltid · ${velgTypeFor ? DAGNAVN[velgTypeFor] : ''}`}
      >
        <div className="flex flex-col gap-2.5">
          {velgTypeFor &&
            MÅLTIDSTYPER.map((t) => {
              const m = måltidFor(velgTypeFor, t)
              const status = m ? (m.oppskrifter[0]?.tittel ?? m.notat) : 'Ingenting planlagt'
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => åpneMåltid(velgTypeFor, t)}
                  className={cn(cardVariants({ interactive: true }), 'flex min-h-[58px] items-center justify-between gap-3 px-4')}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="font-bold">{t}</span>
                    <span className="truncate text-xs text-muted-foreground">{status}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-primary" aria-hidden />
                </button>
              )
            })}
        </div>
      </Sheet>

      {/* The chosen måltid. key resets the panel's local state when another måltid is chosen */}
      <Sheet
        open={valgt !== null}
        onClose={() => setValgt(null)}
        title={valgt ? `${DAGNAVN[valgt.dag]} · ${valgt.måltidstype}` : ''}
      >
        {valgt && (
          <MåltidPanel
            key={`${ukestart}-${valgt.dag}-${valgt.måltidstype}`}
            ukestart={ukestart}
            dag={valgt.dag}
            måltidstype={valgt.måltidstype}
            måltid={valgtMåltid}
            alleOppskrifter={oppskrifter}
          />
        )}
      </Sheet>
    </div>
  )
}
