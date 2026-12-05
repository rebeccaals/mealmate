import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, Trash2 } from 'lucide-react'
import {
  useEndreBilderekkefølgeMutation,
  useLastOppBildeMutation,
  useSlettBildeMutation,
} from '@/features/oppskrifter/oppskrifterApi'
import { bildeUrl, forminsk } from '@/lib/bilde'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

const MAKS = 10

/**
 * The oppskrift's bilder in a Sheet: add (several at once, made smaller first), move left/right,
 * delete. The first one is shown on the oppskrift's card. Every change is saved straight away.
 */
export default function BilderEditor({ oppskriftId, bilder, visHjelpetekst = true }: {
  oppskriftId: string
  bilder: string[]
  /** Off in the form, which explains it itself */
  visHjelpetekst?: boolean
}) {
  const filvelger = useRef<HTMLInputElement>(null)
  const [lastOpp] = useLastOppBildeMutation()
  const [slett, { isLoading: sletter }] = useSlettBildeMutation()
  const [endreRekkefølge, { isLoading: flytter }] = useEndreBilderekkefølgeMutation()
  const [status, setStatus] = useState<string | null>(null)
  const [feil, setFeil] = useState<string | null>(null)

  const leggTil = async (filer: FileList | null) => {
    if (!filer?.length) return
    setFeil(null)
    const valgte = [...filer].slice(0, MAKS - bilder.length)
    try {
      // One at a time, so they keep the order they were picked in
      for (const [i, fil] of valgte.entries()) {
        setStatus(valgte.length > 1 ? `Laster opp ${i + 1} av ${valgte.length} …` : 'Laster opp …')
        await lastOpp({ oppskriftId, bilde: await forminsk(fil) }).unwrap()
      }
    } catch (e) {
      const data = (e as { data?: unknown })?.data
      setFeil(typeof data === 'string' ? data : 'Klarte ikke å laste opp bildet.')
    } finally {
      setStatus(null)
      if (filvelger.current) filvelger.current.value = ''
    }
  }

  const flytt = (index: number, retning: -1 | 1) => {
    const ny = [...bilder]
    ;[ny[index], ny[index + retning]] = [ny[index + retning], ny[index]]
    endreRekkefølge({ oppskriftId, bildeIder: ny })
  }

  return (
    <div className="flex flex-col gap-4">
      {visHjelpetekst && <p className="text-sm text-muted-foreground">Det første bildet vises på oppskriftskortet. Maks {MAKS} bilder.</p>}

      {bilder.length > 0 && (
        <ul className={cn('grid grid-cols-2 gap-3', !visHjelpetekst && 'md:grid-cols-3')}>
          {bilder.map((id, i) => (
            <li key={id} className="flex flex-col gap-1.5">
              <div className="relative">
                <img src={bildeUrl(id)} alt={`Bilde ${i + 1}`} className="aspect-[4/3] w-full rounded-2xl object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-bold text-[#1B1E48]">
                    På kortet
                  </span>
                )}
              </div>
              <div className="flex justify-between">
                <span className="flex">
                  <Button variant="ghost" size="icon" onClick={() => flytt(i, -1)} disabled={flytter || i === 0} aria-label={`Flytt bilde ${i + 1} fremover`}>
                    <ChevronLeft size={18} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => flytt(i, 1)} disabled={flytter || i === bilder.length - 1} aria-label={`Flytt bilde ${i + 1} bakover`}>
                    <ChevronRight size={18} />
                  </Button>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => slett({ oppskriftId, bildeId: id })}
                  disabled={sletter}
                  aria-label={`Slett bilde ${i + 1}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <input
        ref={filvelger}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => leggTil(e.target.files)}
      />
      {feil && <p className="text-sm text-destructive">{feil}</p>}
      <Button
        variant="primary"
        onClick={() => filvelger.current?.click()}
        disabled={status !== null || bilder.length >= MAKS}
        className="self-start"
      >
        <ImagePlus size={18} aria-hidden />
        {status ?? (bilder.length >= MAKS ? `Maks ${MAKS} bilder` : 'Legg til bilder')}
      </Button>
    </div>
  )
}
