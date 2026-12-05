import { AlertTriangle, Check, ShoppingCart } from 'lucide-react'
import { formatUtbytte, type MåltidResponse } from '@mealmate/schemas'
import { cn } from '@/lib/utils'
import { cardVariants } from '@/components/ui/variants'
import { Tag } from '@/components/ui/Chip'

interface Props {
  måltid: MåltidResponse
  /** Colour classes for the måltid's first kategori; null when it has none */
  fargeClassName: string | null
  /** Something already bought for this måltid no longer matches */
  avvik: boolean
  onClick: () => void
  /** Smaller version for the desktop week grid */
  kompakt?: boolean
  /** While editing the ukesmeny: ticked to be removed. Left out when not editing */
  valgt?: boolean
}

/**
 * A planned måltid: a colour square with the first letter; then the måltidstype (with a cart when
 * it's in the handleliste, and a warning sign if something bought no longer matches), the first
 * oppskrift (or the notat in italics), the kategorier as labels in their colours, "+1 oppskrift",
 * and the porsjoner — each on its own line.
 */
export function MåltidKort({ måltid, fargeClassName, avvik, onClick, kompakt = false, valgt }: Props) {
  const velges = valgt !== undefined
  const [første, ...resten] = måltid.oppskrifter
  const tittel = første ? første.tittel : (måltid.notat ?? '')
  // The måltid's porsjoner, unless every oppskrift makes something else ("2 brød", with its own antall):
  // then that, or nothing when there are several
  const utbytte = !første
    ? null
    : måltid.oppskrifter.some((o) => !o.stykk)
      ? `${måltid.porsjoner} porsjoner`
      : resten.length === 0
        ? formatUtbytte(første.antall ?? første.porsjoner, første.stykk)
        : null

  const type = (
    <span className={cn('flex items-center gap-1.5 font-bold tracking-[0.06em] text-muted-foreground uppercase', kompakt ? 'text-[10px]' : 'text-[11px]')}>
      {måltid.måltidstype}
      {måltid.iHandlelisten && (
        <span
          className={cn('flex items-center gap-1 normal-case', avvik && 'text-amber-400')}
          title={avvik ? 'Noe som er kjøpt stemmer ikke lenger' : 'I handlelisten'}
        >
          <ShoppingCart size={12} aria-hidden />
          {avvik && <AlertTriangle size={12} aria-hidden />}
          <span className="sr-only">{avvik ? 'I handlelisten, men noe som er kjøpt stemmer ikke lenger' : 'I handlelisten'}</span>
        </span>
      )}
    </span>
  )
  const linje = cn('text-muted-foreground', kompakt ? 'text-[11px]' : 'text-xs')

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={velges ? valgt : undefined}
      className={cn(
        cardVariants({ interactive: true }),
        'relative flex w-full text-left',
        velges && 'pr-9',
        valgt && 'border-primary ring-2 ring-primary ring-inset',
        kompakt ? 'min-h-[104px] flex-col gap-1.5 rounded-2xl p-2.5' : 'items-center gap-3 rounded-[20px] p-2.5',
      )}
    >
      {/* While editing: a round tick box in the corner */}
      {velges && (
        <span
          aria-hidden
          className={cn(
            'absolute top-2.5 right-2.5 flex size-5 items-center justify-center rounded-full border-[1.5px]',
            valgt ? 'border-primary bg-primary text-primary-foreground' : 'border-white/50 bg-black/20',
          )}
        >
          {valgt && <Check size={13} strokeWidth={3} />}
        </span>
      )}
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
        {kompakt && type}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {!kompakt && type}
        <span className={cn('leading-tight font-bold', kompakt ? 'text-sm' : 'text-base', !første && 'font-semibold text-primary italic')}>
          {tittel}
        </span>
        {måltid.kategorier.length > 0 && (
          <span className="my-0.5 flex flex-wrap gap-1">
            {måltid.kategorier.map((k) => (
              <Tag key={k.id} farge={k.farge} className={kompakt ? 'px-2 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'}>
                {k.navn}
              </Tag>
            ))}
          </span>
        )}
        {resten.length > 0 && <span className={linje}>+{resten.length} {resten.length === 1 ? 'oppskrift' : 'oppskrifter'}</span>}
        {utbytte && <span className={linje}>{utbytte}</span>}
      </span>
    </button>
  )
}
