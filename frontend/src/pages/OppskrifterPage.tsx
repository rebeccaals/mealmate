import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { MÅLTIDSTYPER, type Måltidstype, type OppskriftListItem } from '@mealmate/schemas'
import { useGetOppskrifterQuery } from '@/features/oppskrifter/oppskrifterApi'
import { useGetKategorierQuery } from '@/features/kategorier/kategorierApi'
import { useKategoriFarge } from '@/features/kategorier/useKategoriFarge'
import { PageHeader } from '@/components/layout/PageHeader'
import { Chip } from '@/components/ui/Chip'
import { SearchInput } from '@/components/ui/Input'
import { Skeleton } from '@/components/ui/Skeleton'
import { buttonVariants, cardVariants } from '@/components/ui/variants'
import { cn } from '@/lib/utils'

function tidOgPorsjoner(o: OppskriftListItem) {
  const tid = (o.forberedelsestidMinutter ?? 0) + (o.tilberedningstidMinutter ?? 0)
  return [tid > 0 && `${tid} min`, `${o.porsjoner} porsjoner`].filter(Boolean).join(' · ')
}

function OppskriftKort({ oppskrift }: { oppskrift: OppskriftListItem }) {
  const kategoriFarge = useKategoriFarge()
  const første = oppskrift.kategorier[0]

  return (
    <Link
      to={`/oppskrifter/${oppskrift.id}`}
      className={cn(cardVariants({ interactive: true }), 'flex flex-col overflow-hidden')}
    >
      {/* Colour block in the first kategori's colour — stands in for a photo */}
      <div
        className={cn(
          'relative flex h-26 items-end justify-end overflow-hidden rounded-b-[18px] px-3 md:h-34',
          kategoriFarge(første?.id).className,
        )}
      >
        {første && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-bold text-[#1B1E48]">
            {første.navn}
          </span>
        )}
        <span aria-hidden className="font-display text-[84px] leading-[0.8] font-extrabold tracking-tighter md:text-[104px]">
          {oppskrift.tittel.charAt(0)}
        </span>
      </div>
      <div className="flex flex-col gap-1 px-3 pt-2.5 pb-3.5">
        <span className="leading-tight font-bold">{oppskrift.tittel}</span>
        <span className="text-xs text-muted-foreground">{tidOgPorsjoner(oppskrift)}</span>
      </div>
    </Link>
  )
}

export default function OppskrifterPage() {
  const { data: oppskrifter = [], isLoading } = useGetOppskrifterQuery()
  const { data: kategorier = [] } = useGetKategorierQuery()
  const [søk, setSøk] = useState('')
  const [valgtKategori, setValgtKategori] = useState<string | null>(null)
  const [valgtMåltidstype, setValgtMåltidstype] = useState<Måltidstype | null>(null)

  const q = søk.trim().toLowerCase()
  const treff = oppskrifter.filter(
    (o) =>
      (!valgtKategori || o.kategorier.some((k) => k.id === valgtKategori)) &&
      (!valgtMåltidstype || o.måltidstyper.includes(valgtMåltidstype)) &&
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

      {/* Filters: måltidstype, then kategori. Each row picks one (or "Alle"), and they combine with the search */}
      <div className="-mx-4 mb-2.5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <Chip selected={valgtMåltidstype === null} onClick={() => setValgtMåltidstype(null)}>
          Alle måltider
        </Chip>
        {MÅLTIDSTYPER.map((t) => (
          <Chip key={t} selected={valgtMåltidstype === t} onClick={() => setValgtMåltidstype(t)}>
            {t}
          </Chip>
        ))}
      </div>

      {kategorier.length > 0 && (
        <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          <Chip selected={valgtKategori === null} onClick={() => setValgtKategori(null)}>
            Alle kategorier
          </Chip>
          {kategorier.map((k) => (
            <Chip key={k.id} selected={valgtKategori === k.id} onClick={() => setValgtKategori(k.id)}>
              {k.navn}
            </Chip>
          ))}
        </div>
      )}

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
