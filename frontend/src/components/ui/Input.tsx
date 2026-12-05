import type { ComponentProps } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fieldClass } from './variants'

/** Single-line text field. Works with react-hook-form's register(). */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(fieldClass, 'h-12 rounded-full px-4 text-[15px]', className)} {...props} />
}

/** Multi-line text field, e.g. for steps or a pasted ingredient list. */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldClass, 'min-h-24 rounded-2xl px-4 py-3 text-[15px]', className)} {...props} />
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
