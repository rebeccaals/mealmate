import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ChefHat, ChevronLeft, ImagePlus, MoreHorizontal, Pencil, Undo2, Trash2, Minus, Plus, ShoppingCart, Check } from 'lucide-react'
import { formatMengde, storForbokstav, type IngrediensResponse } from '@mealmate/schemas'
import { useGetOppskriftQuery, useDeleteOppskriftMutation, useSettLagetMutation } from '@/features/oppskrifter/oppskrifterApi'
import { useLeggTilOppskriftMutation } from '@/features/handleliste/handlelisteApi'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Sheet } from '@/components/ui/Sheet'
import { ViHarLagetOppskrift } from '@/components/matlager/ViHarLagetDette'
import BilderEditor from '@/components/oppskrifter/BilderEditor'
import Bildevisning from '@/components/oppskrifter/Bildevisning'
import { bildeUrl } from '@/lib/bilde'
import { Skeleton, SkeletonList } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

/** "300 g", "2" (stk is left out), or "" when the ingrediens has no amount (e.g. salt og pepper) */
function skalertMengde(i: IngrediensResponse, faktor: number) {
  if (i.mengde === null) return ''
  const enhet = i.enhet && i.enhet !== 'stk' ? ` ${i.enhet}` : ''
  return `${formatMengde(i.mengde * faktor)}${enhet}`
}

export default function OppskriftDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: oppskrift, isLoading } = useGetOppskriftQuery(id!)
  const [deleteOppskrift, { isLoading: isDeleting }] = useDeleteOppskriftMutation()
  const [settLaget, { isLoading: setterLaget }] = useSettLagetMutation()
  const [leggTilOppskrift, { isLoading: leggerTil, isSuccess: lagtTil, reset: nullstill }] = useLeggTilOppskriftMutation()
  // null = the oppskrift's own porsjoner
  const [porsjoner, setPorsjoner] = useState<number | null>(null)
  // Ingredienser ticked off while cooking (only kept while the page is open)
  const [avkrysset, setAvkrysset] = useState<Set<string>>(new Set())
  const [menyÅpen, setMenyÅpen] = useState(false)
  const [lagetÅpen, setLagetÅpen] = useState(false)
  const [bilderÅpen, setBilderÅpen] = useState(false)
  // The bilde shown over the whole screen, or null
  const [visBilde, setVisBilde] = useState<number | null>(null)

  const handleDelete = async () => {
    if (!confirm('Slette denne oppskriften? Det kan ikke angres.')) return
    await deleteOppskrift(id!)
    navigate('/oppskrifter')
  }

  if (isLoading) {
    return (
      <div role="status" aria-label="Laster" className="flex flex-col gap-4">
        <Skeleton className="-mx-4 -mt-4 h-56 rounded-none rounded-b-[28px] md:mx-0 md:mt-0 md:rounded-xl" />
        <SkeletonList rows={5} />
      </div>
    )
  }
  if (!oppskrift) return <p className="text-muted-foreground">Fant ikke oppskriften.</p>

  const valgtePorsjoner = porsjoner ?? oppskrift.porsjoner
  const faktor = valgtePorsjoner / oppskrift.porsjoner
  const totalTid = (oppskrift.forberedelsestidMinutter ?? 0) + (oppskrift.tilberedningstidMinutter ?? 0)
  const forside = oppskrift.bilder[0]

  const endrePorsjoner = (ny: number) => {
    setPorsjoner(Math.min(50, Math.max(1, ny)))
    nullstill()
  }
  const veksle = (ingrediensId: string) =>
    setAvkrysset((forrige) => {
      const neste = new Set(forrige)
      if (neste.has(ingrediensId)) neste.delete(ingrediensId)
      else neste.add(ingrediensId)
      return neste
    })

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      {/* Hero: the first bilde (darkened at the bottom so the title can be read), or a plain block */}
      <div
        className={cn(
          'relative isolate -mx-4 -mt-4 flex flex-col gap-2.5 overflow-hidden rounded-b-[28px] px-5 pt-1 pb-6',
          'md:mx-0 md:mt-0 md:rounded-xl md:p-8',
          forside ? 'min-h-80 text-white md:min-h-96' : 'bg-secondary text-secondary-foreground',
        )}
      >
        {forside && (
          <>
            <img src={bildeUrl(forside)} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
            <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/20 to-black/40" />
          </>
        )}
        <div className="-mx-2 flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate('/oppskrifter')} className="px-2 text-inherit hover:bg-white/15">
            <ChevronLeft size={22} aria-hidden />
            Oppskrifter
          </Button>
          <div className="flex items-center gap-1">
            <Link
              to={`/oppskrifter/${id}/rediger`}
              className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/80 px-4 text-sm font-bold text-[#1B1E48] transition-colors hover:bg-white"
            >
              <Pencil size={14} aria-hidden />
              Rediger
            </Link>
            <Button variant="ghost" size="icon" aria-label="Flere valg" onClick={() => setMenyÅpen(true)} className="text-inherit hover:bg-white/15">
              <MoreHorizontal size={22} />
            </Button>
          </div>
        </div>
        {forside && <div className="flex-1" />}
        <h1 className="text-[2rem] leading-[1.05] font-extrabold tracking-tight md:text-5xl">{oppskrift.tittel}</h1>
        {oppskrift.beskrivelse && <p className="max-w-2xl leading-relaxed">{oppskrift.beskrivelse}</p>}
      </div>

      {/* All the bilder, when there's more than one; tap one to see it over the whole screen */}
      {oppskrift.bilder.length > 1 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {oppskrift.bilder.map((b, i) => (
            <button key={b} type="button" onClick={() => setVisBilde(i)} aria-label={`Vis bilde ${i + 1}`} className="shrink-0 cursor-pointer">
              <img src={bildeUrl(b)} alt="" loading="lazy" className="h-24 w-32 rounded-xl object-cover md:h-28 md:w-40" />
            </button>
          ))}
        </div>
      )}

      {/* Time and porsjoner. Changing porsjoner scales the ingredienser and what's added to the handleliste */}
      <div className="grid grid-cols-2 gap-2.5 md:flex md:gap-3">
        {/* Both cards: the label the same distance from the top (py-3), and the value in a row of the same
            height (h-8), so "20 min" and the porsjoner number line up. Hence the small − / + (32 px) */}
        <Card className="flex flex-col gap-0.5 px-4 py-3 md:min-w-40">
          <span className="text-xs font-bold text-muted-foreground">Tid</span>
          <span className="flex h-8 items-center font-display text-2xl leading-none font-extrabold">{totalTid > 0 ? `${totalTid} min` : '–'}</span>
        </Card>
        <Card className="flex flex-col gap-0.5 py-3 pr-3 pl-4">
          {/* "Porsjoner", or what it makes instead ("Brød") */}
          <span className="text-xs font-bold text-muted-foreground">{oppskrift.stykk ? storForbokstav(oppskrift.stykk) : 'Porsjoner'}</span>
          <div className="flex h-8 items-center justify-between gap-2">
            <Button size="icon" aria-label={`Færre ${oppskrift.stykk ?? 'porsjoner'}`} onClick={() => endrePorsjoner(valgtePorsjoner - 1)} disabled={valgtePorsjoner <= 1} className="size-8">
              <Minus size={14} />
            </Button>
            <span className="font-display text-2xl leading-none font-extrabold tabular-nums" aria-live="polite">
              {valgtePorsjoner}
            </span>
            <Button size="icon" aria-label={`Flere ${oppskrift.stykk ?? 'porsjoner'}`} onClick={() => endrePorsjoner(valgtePorsjoner + 1)} disabled={valgtePorsjoner >= 50} className="size-8">
              <Plus size={14} />
            </Button>
          </div>
        </Card>
        {/* One-off: adds the ingredienser scaled to the chosen porsjoner; not kept in sync afterwards */}
        <Button
          variant="primary"
          size="lg"
          onClick={() => leggTilOppskrift({ oppskriftId: oppskrift.id, porsjoner: valgtePorsjoner })}
          disabled={leggerTil}
          className="col-span-2 md:ml-auto md:self-center"
        >
          {lagtTil ? <Check size={18} aria-hidden /> : <ShoppingCart size={18} aria-hidden />}
          {lagtTil ? 'Lagt i handlelisten' : 'Legg i handlelisten'}
        </Button>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2 md:gap-6">
        <section className="flex flex-col gap-2">
          <h2 className="text-[1.375rem] font-extrabold">Ingredienser</h2>
          <Card className="px-4 py-1">
            <ul>
              {oppskrift.ingredienser.map((i) => {
                const på = avkrysset.has(i.id)
                return (
                  <li key={i.id} className="border-b last:border-b-0">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={på}
                      onClick={() => veksle(i.id)}
                      className="flex min-h-12 w-full cursor-pointer items-center gap-3 py-1.5 text-left"
                    >
                      <Checkbox checked={på} />
                      <span className={cn('flex-1 leading-snug', på && 'line-through opacity-50')}>
                        {i.navn}
                        {i.merknad && <span className="text-muted-foreground">, {i.merknad}</span>}
                      </span>
                      <span className={cn('text-sm text-muted-foreground tabular-nums', på && 'line-through opacity-50')}>
                        {skalertMengde(i, faktor)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </Card>
          {/* After cooking: mark what was used up in the matlager, at the porsjoner chosen above */}
          <Button variant="secondary" onClick={() => setLagetÅpen(true)} className="mt-3 self-start">
            <ChefHat size={16} aria-hidden /> Vi har laget dette
          </Button>
        </section>

        <section className="flex flex-col gap-3.5">
          <h2 className="text-[1.375rem] font-extrabold">Slik gjør du</h2>
          <ol className="flex flex-col gap-3.5">
            {oppskrift.steg.map((steg, index) => (
              <li key={index} className="flex items-start gap-3.5">
                <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-primary font-display font-extrabold text-primary-foreground">
                  {index + 1}
                </span>
                <p className="mt-1 leading-relaxed">{steg}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <Sheet open={lagetÅpen} onClose={() => setLagetÅpen(false)} title="Vi har laget dette" midtstilt>
        {lagetÅpen && <ViHarLagetOppskrift oppskrift={oppskrift} porsjoner={valgtePorsjoner} onFerdig={() => setLagetÅpen(false)} />}
      </Sheet>

      <Sheet open={bilderÅpen} onClose={() => setBilderÅpen(false)} title="Bilder">
        <BilderEditor oppskriftId={oppskrift.id} bilder={oppskrift.bilder} />
      </Sheet>

      {visBilde !== null && (
        <Bildevisning bilder={oppskrift.bilder} index={visBilde} onIndex={setVisBilde} onLukk={() => setVisBilde(null)} />
      )}

      <Sheet open={menyÅpen} onClose={() => setMenyÅpen(false)} title="Flere valg">
        <Button
          variant="secondary"
          size="lg"
          onClick={() => {
            setMenyÅpen(false)
            setBilderÅpen(true)
          }}
          className="justify-start"
        >
          <ImagePlus size={18} aria-hidden />
          {oppskrift.bilder.length > 0 ? `Bilder (${oppskrift.bilder.length})` : 'Legg til bilder'}
        </Button>
        {/* Laget / aldri laget før is set here (and by "Vi har laget dette"); it isn't shown on the page,
            only used by the filter on the oppskrift list */}
        <Button
          variant="secondary"
          size="lg"
          onClick={async () => {
            await settLaget({ oppskriftIder: [oppskrift.id], laget: !oppskrift.laget }).unwrap()
            setMenyÅpen(false)
          }}
          disabled={setterLaget}
          className="justify-start"
        >
          {oppskrift.laget ? <Undo2 size={18} aria-hidden /> : <Check size={18} aria-hidden />}
          {oppskrift.laget ? 'Merk som aldri laget før' : 'Merk som laget'}
        </Button>
        <Button variant="destructive" size="lg" onClick={handleDelete} disabled={isDeleting} className="justify-start">
          <Trash2 size={18} aria-hidden />
          Slett oppskriften
        </Button>
      </Sheet>
    </div>
  )
}
