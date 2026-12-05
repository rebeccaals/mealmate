import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Check, Plus } from 'lucide-react'
import { MÅLTIDSTYPER, formatUtbytte, type Måltidstype, type OppskriftListItem } from '@mealmate/schemas'
import { useGetOppskrifterQuery } from '@/features/oppskrifter/oppskrifterApi'
import { PageHeader } from '@/components/layout/PageHeader'
import { SearchInput } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { buttonVariants, cardVariants } from '@/components/ui/variants'
import { bildeUrl } from '@/lib/bilde'
import { cn } from '@/lib/utils'

function tidOgPorsjoner(o: OppskriftListItem) {
  const tid = (o.forberedelsestidMinutter ?? 0) + (o.tilberedningstidMinutter ?? 0)
  return [tid > 0 && `${tid} min`, formatUtbytte(o.porsjoner, o.stykk)].filter(Boolean).join(' · ')
}

function OppskriftKort({ oppskrift }: { oppskrift: OppskriftListItem }) {

  return (
    <Link
      to={`/oppskrifter/${oppskrift.id}`}
      className={cn(cardVariants({ interactive: true }), 'flex flex-col overflow-hidden')}
    >
      {/* The first bilde, or a plain block with the first letter when there's none (kategorier belong to
          måltider, so their colours aren't used here) */}
      {oppskrift.forsidebilde ? (
        <img
          src={bildeUrl(oppskrift.forsidebilde)}
          alt=""
          loading="lazy"
          className="h-26 w-full rounded-b-[18px] object-cover md:h-34"
        />
      ) : (
        <div
          className={cn(
            'relative flex h-26 items-end justify-end overflow-hidden rounded-b-[18px] px-3 md:h-34',
            'bg-secondary text-secondary-foreground',
          )}
        >
          <span aria-hidden className="font-display text-[84px] leading-[0.8] font-extrabold tracking-tighter md:text-[104px]">
            {oppskrift.tittel.charAt(0)}
          </span>
        </div>
      )}
      <div className="flex flex-col gap-1 px-3 pt-2.5 pb-3.5">
        <span className="leading-tight font-bold">{oppskrift.tittel}</span>
        <span className="text-xs text-muted-foreground">{tidOgPorsjoner(oppskrift)}</span>
      </div>
    </Link>
  )
}

// A filter you turn on and off: a rounded rectangle with a small box in front. `rund` makes the box a
// radio circle (a dot when chosen) for filters where only one can be on, like "Aldri laget før" / "Laget";
// otherwise it's a checkbox (a ✓ when chosen) for "tick as many as you like". Same width either way
function FilterKnapp({ valgt, onClick, rund = false, children }: { valgt: boolean; onClick: () => void; rund?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={valgt}
      onClick={onClick}
      className={cn(
        'inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-sm font-bold whitespace-nowrap transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        valgt ? 'border-primary bg-primary/15' : 'border-input bg-card hover:bg-white/12',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'flex size-4 shrink-0 items-center justify-center border-[1.5px]',
          rund ? 'rounded-full' : 'rounded-[5px]',
          valgt ? (rund ? 'border-primary' : 'border-primary bg-primary text-primary-foreground') : 'border-white/45',
        )}
      >
        {valgt && (rund ? <span className="size-2 rounded-full bg-primary" /> : <Check size={12} strokeWidth={3} />)}
      </span>
      {children}
    </button>
  )
}

export default function OppskrifterPage() {
  const { data: oppskrifter = [], isLoading } = useGetOppskrifterQuery()
  const [søk, setSøk] = useState('')
  // null = both; tapping the chosen one again clears it
  const [laget, setLaget] = useState<boolean | null>(null)
  // Several can be chosen; none = all. An oppskrift is shown if it suits any of them
  const [måltidstyper, setMåltidstyper] = useState<Måltidstype[]>([])
  const veksleMåltidstype = (t: Måltidstype) =>
    setMåltidstyper((valgte) => (valgte.includes(t) ? valgte.filter((v) => v !== t) : [...valgte, t]))

  const q = søk.trim().toLowerCase()
  const treff = oppskrifter.filter(
    (o) =>
      (laget === null || o.laget === laget) &&
      (måltidstyper.length === 0 || o.måltidstyper.some((t) => måltidstyper.includes(t))) &&
      o.tittel.toLowerCase().includes(q),
  )

  return (
    <div>
      <PageHeader
        title="Oppskrifter"
        actions={
          <Link to="/oppskrifter/ny" className={cn(buttonVariants({ variant: 'primary' }), 'hidden md:inline-flex')}>
            <Plus size={18} aria-hidden />
            Ny oppskrift
          </Link>
        }
      >
        <SearchInput
          value={søk}
          onChange={(e) => setSøk(e.target.value)}
          placeholder="Hva har du lyst på?"
          aria-label="Søk i oppskrifter"
          className="bg-white/10 md:max-w-sm"
        />
      </PageHeader>

      {/* Filters in one row: måltidstyper (several at once, none = all), then "Aldri laget før" / "Laget"
          (tap again to clear). Each is a rounded rectangle with a small checkbox (FilterKnapp).
          They combine with the search */}
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {MÅLTIDSTYPER.map((t) => (
          <FilterKnapp key={t} valgt={måltidstyper.includes(t)} onClick={() => veksleMåltidstype(t)}>
            {t}
          </FilterKnapp>
        ))}
        <span aria-hidden className="mx-1 w-px shrink-0 self-stretch bg-white/15" />
        <FilterKnapp rund valgt={laget === false} onClick={() => setLaget(laget === false ? null : false)}>
          Aldri laget før
        </FilterKnapp>
        <FilterKnapp rund valgt={laget === true} onClick={() => setLaget(laget === true ? null : true)}>
          Laget
        </FilterKnapp>
      </div>


      {isLoading && (
        <div role="status" aria-label="Laster" className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] md:gap-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-44 md:h-52" />
          ))}
        </div>
      )}

      {!isLoading && oppskrifter.length === 0 && (
        <p className="mt-12 text-center text-muted-foreground">Ingen oppskrifter ennå. Legg inn den første!</p>
      )}
      {!isLoading && oppskrifter.length > 0 && treff.length === 0 && (
        <p className="mt-12 text-center text-muted-foreground">Ingen oppskrifter passer søket og filtrene.</p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] md:gap-4">
        {treff.map((o) => (
          <OppskriftKort key={o.id} oppskrift={o} />
        ))}
      </div>

      {/* Floating "Ny oppskrift" button on a phone, above the bottom nav */}
      <Link
        to="/oppskrifter/ny"
        className={cn(
          buttonVariants({ variant: 'primary', size: 'lg' }),
          'fixed right-4 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-20 shadow-[0_6px_18px_rgba(10,12,40,0.4)] md:hidden',
        )}
      >
        <Plus size={20} aria-hidden />
        Ny oppskrift
      </Link>
    </div>
  )
}
