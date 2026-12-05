import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChefHat, X, Minus, Plus, ShoppingCart } from 'lucide-react'
import {
  STANDARD_PORSJONER,
  type DayOfWeek,
  type Måltidstype,
  type MåltidResponse,
  type OppskriftListItem,
  type SaveMåltidRequest,
} from '@mealmate/schemas'
import { useSaveMåltidMutation } from '@/features/ukesmeny/ukesmenyApi'
import { useFjernMåltidMutation, useLeggTilMåltiderMutation } from '@/features/handleliste/handlelisteApi'
import { useKategoriFarge } from '@/features/kategorier/useKategoriFarge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, SearchInput } from '@/components/ui/Input'
import ViHarLagetMåltid from '@/components/matlager/ViHarLagetMåltid'
import { cn } from '@/lib/utils'

interface Props {
  ukestart: string
  dag: DayOfWeek
  måltidstype: Måltidstype
  måltid: MåltidResponse | undefined
  alleOppskrifter: OppskriftListItem[]
}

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
  const fargeFor = (oppskriftId: string) =>
    kategoriFarge(alleOppskrifter.find((o) => o.id === oppskriftId)?.kategorier[0]?.id).className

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

  const valgteIder = new Set(valgte.map((o) => o.id))
  const forslag = alleOppskrifter
    .filter((o) => !valgteIder.has(o.id))
    .filter((o) => o.tittel.toLowerCase().includes(søk.trim().toLowerCase()))

  const erTomt = valgte.length === 0 && !måltid?.notat

  if (laget && måltid && valgte.length > 0) return <ViHarLagetMåltid måltid={måltid} onTilbake={() => setLaget(false)} />

  return (
    <div className="flex flex-col gap-4">
      {/* Valgte oppskrifter, in their kategori colour. Tap the name to open the oppskrift */}
      {valgte.length > 0 && (
        <ul className="flex flex-col gap-2">
          {valgte.map((o) => (
            <li key={o.id} className={cn('flex items-center rounded-2xl pl-3.5', fargeFor(o.id))}>
              <button
                type="button"
                onClick={() => navigate(`/oppskrifter/${o.id}`)}
                className="min-h-13 flex-1 cursor-pointer text-left font-bold"
              >
                {o.tittel}
              </button>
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
                <span
                  aria-hidden
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-xl font-display text-xl font-extrabold',
                    kategoriFarge(o.kategorier[0]?.id).className,
                  )}
                >
                  {o.tittel.charAt(0)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold">{o.tittel}</span>
                  {o.kategorier[0] && <span className="text-xs text-muted-foreground">{o.kategorier[0].navn}</span>}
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
