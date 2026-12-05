import { AlertTriangle, ShoppingCart } from 'lucide-react'
import type { MåltidResponse } from '@mealmate/schemas'
import { cn } from '@/lib/utils'
import { cardVariants } from '@/components/ui/variants'

interface Props {
  måltid: MåltidResponse
  /** Colour classes for the måltid's first kategori; null when it has none */
  fargeClassName: string | null
  /** Something already bought for this måltid no longer matches */
  avvik: boolean
  onClick: () => void
  /** Smaller version for the desktop week grid */
  kompakt?: boolean
}

/**
 * A planned måltid: a colour square with the first letter, the måltidstype, the
 * first oppskrift (or the notat in italics), and "+1 oppskrift · 4 porsjoner".
 * A cart shows it's in the handleliste; a warning sign if something bought no
 * longer matches.
 */
export function MåltidKort({ måltid, fargeClassName, avvik, onClick, kompakt = false }: Props) {
  const [første, ...resten] = måltid.oppskrifter
  const tittel = første ? første.tittel : (måltid.notat ?? '')
  // The kategorier first ("Mealprep"): how it's made is the point of them in the ukesmeny
  const detaljer = [
    måltid.kategorier.length > 0 && måltid.kategorier.map((k) => k.navn).join(', '),
    resten.length > 0 && `+${resten.length} ${resten.length === 1 ? 'oppskrift' : 'oppskrifter'}`,
    første && `${måltid.porsjoner} porsjoner`,
  ].filter(Boolean)

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        cardVariants({ interactive: true }),
        'flex w-full',
        kompakt ? 'min-h-[104px] flex-col gap-1.5 rounded-2xl p-2.5' : 'items-center gap-3 rounded-[20px] p-2.5',
      )}
    >
      <span className={cn('flex items-center gap-2', kompakt ? '' : 'contents')}>
        <span
          aria-hidden
          className={cn(
            'flex shrink-0 items-center justify-center font-display font-extrabold',
            kompakt ? 'size-[26px] rounded-lg text-sm' : 'size-13 rounded-[15px] text-[26px]',
            fargeClassName ?? 'bg-white/16 text-foreground',
          )}
        >
          {tittel.charAt(0)}
        </span>
        {kompakt && (
          <span className="text-[10px] font-bold tracking-[0.06em] text-muted-foreground uppercase">{måltid.måltidstype}</span>
        )}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {!kompakt && (
          <span className="text-[11px] font-bold tracking-[0.06em] text-muted-foreground uppercase">{måltid.måltidstype}</span>
        )}
        <span className={cn('leading-tight font-bold', kompakt ? 'text-sm' : 'text-base', !første && 'font-semibold text-primary italic')}>
          {tittel}
        </span>
        {(detaljer.length > 0 || måltid.iHandlelisten) && (
          <span className={cn('flex flex-wrap items-center gap-x-2 text-muted-foreground', kompakt ? 'text-[11px]' : 'text-xs')}>
            {detaljer.length > 0 && <span>{detaljer.join(' · ')}</span>}
            {måltid.iHandlelisten && (
              <span
                className={cn('flex items-center gap-1', avvik && 'text-amber-400')}
                title={avvik ? 'Noe som er kjøpt stemmer ikke lenger' : 'I handlelisten'}
              >
                <ShoppingCart size={12} aria-hidden />
                {avvik && <AlertTriangle size={12} aria-hidden />}
                <span className="sr-only">{avvik ? 'I handlelisten, men noe som er kjøpt stemmer ikke lenger' : 'I handlelisten'}</span>
              </span>
            )}
          </span>
        )}
      </span>
    </button>
  )
}
