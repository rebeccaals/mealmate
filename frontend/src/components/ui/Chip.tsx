import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { KATEGORI_FARGER, type KategoriFarge } from '@/lib/kategoriFarger'

const base = 'inline-flex shrink-0 items-center rounded-full font-bold whitespace-nowrap'

type ChipButtonProps = ComponentProps<'button'> & { selected?: boolean }

/**
 * A round, toggleable filter button, e.g. the kategori filter above the
 * oppskrifter. `selected` makes it light blue and sets aria-pressed.
 */
export function Chip({ className, selected = false, type = 'button', ...props }: ChipButtonProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={cn(
        base,
        'h-11 px-4 text-sm transition-colors cursor-pointer border',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-input bg-card text-foreground hover:bg-white/12',
        className,
      )}
      {...props}
    />
  )
}

type TagProps = ComponentProps<'span'> & { farge?: KategoriFarge }

/** A small, non-clickable label, e.g. a kategori name in its colour. */
export function Tag({ className, farge, ...props }: TagProps) {
  return (
    <span
      className={cn(
        base,
        'px-2.5 py-1 text-xs',
        farge ? KATEGORI_FARGER[farge].className : 'bg-secondary text-secondary-foreground',
        className,
      )}
      {...props}
    />
  )
}
