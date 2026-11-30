import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { cardVariants } from './variants'

/**
 * A translucent box on the dark background. For a clickable card (a link or
 * button) use cardVariants({ interactive: true }) on that element instead.
 */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn(cardVariants(), className)} {...props} />
}
