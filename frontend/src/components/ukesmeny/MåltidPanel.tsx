import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChefHat, X, Minus, Plus, ShoppingCart } from 'lucide-react'
import {
  STANDARD_PORSJONER,
  formatUtbytte,
  type DayOfWeek,
  type Måltidstype,
  type MåltidResponse,
  type OppskriftListItem,
  type SaveMåltidRequest,
} from '@mealmate/schemas'
import { useSaveMåltidMutation } from '@/features/ukesmeny/ukesmenyApi'
import { useFjernMåltidMutation, useLeggTilMåltiderMutation } from '@/features/handleliste/handlelisteApi'
import { useKategoriFarge } from '@/features/kategorier/useKategoriFarge'
import { useGetKategorierQuery } from '@/features/kategorier/kategorierApi'
import { Link } from 'react-router-dom'
import { bildeUrl } from '@/lib/bilde'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, SearchInput } from '@/components/ui/Input'
import { Chip } from '@/components/ui/Chip'
import ViHarLagetMåltid from '@/components/matlager/ViHarLagetMåltid'
import { cn } from '@/lib/utils'

interface Props {
  ukestart: string
  dag: DayOfWeek
  måltidstype: Måltidstype
  måltid: MåltidResponse | undefined
  alleOppskrifter: OppskriftListItem[]
}

// − / + for the antall of an oppskrift that makes "brød", on the oppskrift's coloured row
const stykkKnapp =
  'flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/15 transition-colors hover:bg-black/25 disabled:cursor-default disabled:opacity-40'

// The contents of the måltid sheet (the title and close button come from <Sheet>).
// Every change is saved straight away — no save button. The måltid is sent as a whole
// (porsjoner + notat + oppskrifter); an empty måltid is removed by the backend.
export default function MåltidPanel({ ukestart, dag, måltidstype, måltid, alleOppskrifter }: Props) {
  const navigate = useNavigate()
  const kategoriFarge = useKategoriFarge()
  const [saveMåltid, { isLoading: isSaving }] = useSaveMåltidMutation()
  const [leggTilMåltider, { isLoading: leggerTil }] = useLeggTilMåltiderMutation()
  const [fjernMåltid, { isLoading: fjerner }] = useFjernMåltidMutation()
  const [søk, setSøk] = useState('')
  const [notat, setNotat] = useState(måltid?.notat ?? '')
  // "Vi har laget dette" replaces the panel's contents until you go back
  const [laget, setLaget] = useState(false)

  const valgte = måltid?.oppskrifter ?? []
  const porsjoner = måltid?.porsjoner ?? STANDARD_PORSJONER
  const { data: alleKategorier = [] } = useGetKategorierQuery()
  const valgteKategorier = måltid?.kategorier.map((k) => k.id) ?? []
  // The chosen oppskrifter are shown in the måltid's colour (its first kategori)
  const farge = kategoriFarge(måltid?.kategorier[0]?.id).className

  const lagre = (endring: Partial<SaveMåltidRequest>) =>
    saveMåltid({
      ukestart,
      dag,
      måltidstype,
      body: {
        porsjoner,
        notat: notat.trim() || null,
        oppskriftIder: valgte.map((o) => o.id),
        ...endring,
      },
    })

  const leggTil = (oppskriftId: string) => {
    lagre({ oppskriftIder: [...valgte.map((o) => o.id), oppskriftId] })
    setSøk('')
  }

  const fjern = (oppskriftId: string) =>
    lagre({ oppskriftIder: valgte.filter((o) => o.id !== oppskriftId).map((o) => o.id) })

  const lagreNotat = () => {
    if ((notat.trim() || null) !== (måltid?.notat ?? null)) lagre({})
  }

  const tøm = () => {
    setNotat('')
    lagre({ notat: null, oppskriftIder: [] })
  }

  const veksleKategori = (id: string) =>
    lagre({ kategoriIder: valgteKategorier.includes(id) ? valgteKategorier.filter((k) => k !== id) : [...valgteKategorier, id] })

  // Oppskrifter that suit this måltidstype first, then the rest (the sort keeps their order otherwise)
  const valgteIder = new Set(valgte.map((o) => o.id))
  const forslag = alleOppskrifter
    .filter((o) => !valgteIder.has(o.id))
    .filter((o) => o.tittel.toLowerCase().includes(søk.trim().toLowerCase()))
    .sort((a, b) => Number(b.måltidstyper.includes(måltidstype)) - Number(a.måltidstyper.includes(måltidstype)))

  const erTomt = valgte.length === 0 && !måltid?.notat
  // Porsjoner only matter to oppskrifter in porsjoner; one that makes "brød" has its own antall
  const brukerPorsjoner = valgte.length === 0 || valgte.some((o) => !o.stykk)

  if (laget && måltid && valgte.length > 0) return <ViHarLagetMåltid måltid={måltid} onTilbake={() => setLaget(false)} />

  return (
    <div className="flex flex-col gap-4">
      {/* Valgte oppskrifter, in their kategori colour. Tap the name to open the oppskrift */}
      {valgte.length > 0 && (
        <ul className="flex flex-col gap-2">
          {valgte.map((o) => (
            <li key={o.id} className={cn('flex items-center rounded-2xl pl-3.5', farge)}>
              <button
                type="button"
                onClick={() => navigate(`/oppskrifter/${o.id}`)}
                className="min-h-13 flex-1 cursor-pointer text-left font-bold"
              >
                {o.tittel}
              </button>
              {/* One that makes "brød": how many this måltid gets, instead of following the porsjoner */}
              {o.stykk && o.antall !== null && (
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => lagre({ antall: { [o.id]: o.antall! - 1 } })}
                    disabled={isSaving || o.antall <= 1}
                    aria-label={`Færre ${o.stykk}`}
                    className={stykkKnapp}
                  >
                    <Minus size={14} aria-hidden />
                  </button>
                  <span className="min-w-12 text-center text-sm font-bold tabular-nums" aria-live="polite">
                    {formatUtbytte(o.antall, o.stykk)}
                  </span>
                  <button
                    type="button"
                    onClick={() => lagre({ antall: { [o.id]: o.antall! + 1 } })}
                    disabled={isSaving || o.antall >= 50}
                    aria-label={`Flere ${o.stykk}`}
                    className={stykkKnapp}
                  >
                    <Plus size={14} aria-hidden />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={() => fjern(o.id)}
                disabled={isSaving}
                aria-label={`Fjern ${o.tittel}`}
                className="flex size-12 cursor-pointer items-center justify-center disabled:opacity-50"
              >
                <X size={18} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      {brukerPorsjoner && (
        <Card className="flex items-center justify-between py-1.5 pr-1.5 pl-4">
          <span className="font-bold">Porsjoner</span>
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              onClick={() => lagre({ porsjoner: porsjoner - 1 })}
              disabled={isSaving || porsjoner <= 1 || erTomt}
              aria-label="Færre porsjoner"
            >
              <Minus size={16} />
            </Button>
            <span className="w-7 text-center font-display text-[22px] font-extrabold tabular-nums">{porsjoner}</span>
            <Button
              size="icon"
              onClick={() => lagre({ porsjoner: porsjoner + 1 })}
              disabled={isSaving || porsjoner >= 50 || erTomt}
              aria-label="Flere porsjoner"
            >
              <Plus size={16} />
            </Button>
          </div>
        </Card>
      )}

      {/* Kategorier: how this måltid is made. They colour it in the ukesmeny (the first one) */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold text-muted-foreground">Kategori</span>
        {alleKategorier.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {alleKategorier.map((k) => (
              <Chip
                key={k.id}
                selected={valgteKategorier.includes(k.id)}
                onClick={() => veksleKategori(k.id)}
                disabled={isSaving || erTomt}
                className="h-10 gap-1.5"
              >
                <span aria-hidden className={cn('size-2.5 rounded-[3px]', kategoriFarge(k.id).className)} />
                {k.navn}
              </Chip>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Ingen kategorier ennå. <Link to="/kategorier" className="font-bold text-primary">Lag dem her</Link>, f.eks. «Mealprep» eller «Fra fryseren».
          </p>
        )}
      </div>

      <label className="flex flex-col gap-1.5 text-[13px] font-bold text-muted-foreground">
        Notat
        <Input
          value={notat}
          onChange={(e) => setNotat(e.target.value)}
          onBlur={lagreNotat}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          maxLength={200}
          placeholder="F.eks. «Rester» eller «Spiser ute»"
          className="font-normal"
        />
      </label>

      <div className="flex flex-col gap-2">
        <SearchInput value={søk} onChange={(e) => setSøk(e.target.value)} placeholder="Legg til oppskrift…" aria-label="Legg til oppskrift" />
        {alleOppskrifter.length === 0 && <p className="text-sm text-muted-foreground">Ingen oppskrifter ennå.</p>}
        {alleOppskrifter.length > 0 && forslag.length === 0 && <p className="text-sm text-muted-foreground">Ingen treff.</p>}
        <ul className="flex flex-col">
          {forslag.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => leggTil(o.id)}
                disabled={isSaving}
                className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-xl p-1 text-left transition-colors hover:bg-accent disabled:opacity-50"
              >
                {o.forsidebilde ? (
                  <img src={bildeUrl(o.forsidebilde)} alt="" loading="lazy" className="size-11 shrink-0 rounded-xl object-cover" />
                ) : (
                  <span
                    aria-hidden
                    className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/12 font-display text-xl font-extrabold"
                  >
                    {o.tittel.charAt(0)}
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold">{o.tittel}</span>
                  {o.måltidstyper.length > 0 && <span className="text-xs text-muted-foreground">{o.måltidstyper.join(' · ')}</span>}
                </span>
                <Plus size={20} className="text-primary" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {/* Handleliste: while added, the list follows changes to this måltid */}
      {måltid &&
        valgte.length > 0 &&
        (måltid.iHandlelisten ? (
          <Card className="flex items-center justify-between gap-2 py-1.5 pr-1.5 pl-4 text-sm">
            <span className="flex items-center gap-1.5">
              <ShoppingCart size={16} aria-hidden /> I handlelisten
            </span>
            <Button variant="ghost" onClick={() => fjernMåltid(måltid.id)} disabled={fjerner} className="text-muted-foreground">
              Fjern fra handlelisten
            </Button>
          </Card>
        ) : (
          <Button onClick={() => leggTilMåltider([måltid.id])} disabled={leggerTil}>
            <ShoppingCart size={16} aria-hidden /> Legg i handlelisten
          </Button>
        ))}

      {/* After cooking: mark what was used up in the matlager */}
      {måltid && valgte.length > 0 && (
        <Button variant="secondary" onClick={() => setLaget(true)}>
          <ChefHat size={16} aria-hidden /> Vi har laget dette
        </Button>
      )}

      {!erTomt && (
        <Button variant="destructive" onClick={tøm} disabled={isSaving}>
          Tøm måltid
        </Button>
      )}
    </div>
  )
}
