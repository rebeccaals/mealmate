import { useLayoutEffect, useRef, type ComponentProps } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fieldClass } from './variants'

/** Single-line text field. Works with react-hook-form's register(). */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClass, 'h-12 rounded-full px-4 text-[15px]', className)} {...props} />
}

// Exactly as tall as the text (border included), so there's no scroll bar and no empty lines
function tilpassHøyde(felt: HTMLTextAreaElement) {
  felt.style.height = 'auto'
  felt.style.height = `${felt.scrollHeight + felt.offsetHeight - felt.clientHeight}px`
}

/**
 * Multi-line text field, e.g. for steps or a pasted ingredient list. With `voks` it starts one line
 * high (as tall as an Input) and grows with the text instead of scrolling. Its corners are half its
 * height on one line (24 px), so it looks like an Input, and stay that round as it grows.
 */
export function Textarea({ className, voks = false, ref, onInput, rows, ...props }: ComponentProps<'textarea'> & { voks?: boolean }) {
  const felt = useRef<HTMLTextAreaElement | null>(null)
  // After every render too, so text filled in by the form (not typed) also gets room
  useLayoutEffect(() => {
    if (voks && felt.current) tilpassHøyde(felt.current)
  })

  return (
    <textarea
      ref={(el) => {
        felt.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      }}
      rows={voks ? 1 : rows}
      onInput={(e) => {
        if (voks) tilpassHøyde(e.currentTarget)
        onInput?.(e)
      }}
      className={cn(fieldClass, 'min-h-24 rounded-2xl px-4 py-3 text-[15px]', voks && 'min-h-12 resize-none overflow-hidden rounded-3xl', className)}
      {...props}
    />
  )
}

/**
 * Native dropdown with the same look as Input, and its own arrow (`select-pil`) with as much room on
 * the right as the text has on the left. To make it narrower, pass `pl-3 pr-9` (not `px-…`, which
 * would cover the arrow).
 */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(fieldClass, 'select-pil h-12 cursor-pointer rounded-full pr-10 pl-4 text-[15px]', className)} {...props} />
}

/**
 * Text field with a magnifying glass in front. Pass an aria-label, since the
 * placeholder disappears once you type.
 */
export function SearchInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <label
      className={cn(
        'flex h-12 items-center gap-2.5 rounded-full border border-input bg-card px-4 text-muted-foreground',
        'focus-within:ring-2 focus-within:ring-ring',
        className,
      )}
    >
      <Search size={18} aria-hidden />
      <input
        type="search"
        className="min-w-0 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
        {...props}
      />
    </label>
  )
}
