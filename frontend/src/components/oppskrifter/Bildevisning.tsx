import { useEffect } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { bildeUrl } from '@/lib/bilde'

/**
 * One bilde over the whole screen, with arrows to the others. Closes on ✕, a tap outside the
 * bilde, or Escape; the arrow keys move too.
 */
export default function Bildevisning({ bilder, index, onIndex, onLukk }: {
  bilder: string[]
  index: number
  onIndex: (index: number) => void
  onLukk: () => void
}) {
  const forrige = index > 0 ? () => onIndex(index - 1) : undefined
  const neste = index < bilder.length - 1 ? () => onIndex(index + 1) : undefined

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onLukk()
      if (e.key === 'ArrowLeft' && index > 0) onIndex(index - 1)
      if (e.key === 'ArrowRight' && index < bilder.length - 1) onIndex(index + 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, bilder.length, onIndex, onLukk])

  const knapp = 'absolute flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25'

  return (
    <div role="dialog" aria-modal="true" aria-label={`Bilde ${index + 1} av ${bilder.length}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={onLukk}>
      <img
        src={bildeUrl(bilder[index])}
        alt={`Bilde ${index + 1} av ${bilder.length}`}
        className="max-h-full max-w-full rounded-xl object-contain"
        onClick={(e) => e.stopPropagation()}
      />
      <button type="button" onClick={onLukk} aria-label="Lukk" className={`${knapp} top-4 right-4`}>
        <X size={20} />
      </button>
      {forrige && (
        <button type="button" onClick={(e) => { e.stopPropagation(); forrige() }} aria-label="Forrige bilde" className={`${knapp} left-3`}>
          <ChevronLeft size={22} />
        </button>
      )}
      {neste && (
        <button type="button" onClick={(e) => { e.stopPropagation(); neste() }} aria-label="Neste bilde" className={`${knapp} right-3`}>
          <ChevronRight size={22} />
        </button>
      )}
    </div>
  )
}
