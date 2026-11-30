import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * The square tick box shown in handleliste and ingredient rows. It is only the
 * picture: the whole row is the button you tap, so put role="checkbox" and
 * aria-checked on that row, not here.
 */
export function Checkbox({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-[7px] border-2 transition-colors',
        checked ? 'border-primary bg-primary text-primary-foreground' : 'border-white/45 text-transparent',
        className,
      )}
    >
      <Check size={14} strokeWidth={3.2} />
    </span>
  )
}
