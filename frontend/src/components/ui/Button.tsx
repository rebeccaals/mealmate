import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'
import { buttonVariants, type ButtonVariantProps } from './variants'

type ButtonProps = ComponentProps<'button'> & ButtonVariantProps

/**
 * The app's button. Variants: primary (light blue, the main action), secondary,
 * ghost and destructive. Sizes: md, lg and icon (square — needs an aria-label).
 * Defaults to type="button" so it never submits a form by accident.
 */
export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
