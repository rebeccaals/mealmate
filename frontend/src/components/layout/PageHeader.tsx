import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: ReactNode
  /** Buttons to the right of the title, e.g. week navigation or "Ny oppskrift" */
  actions?: ReactNode
  /** Extra content under the title, e.g. a search field or the week's colour strip */
  children?: ReactNode
  className?: string
}

/**
 * The top of a page. On a phone it's the navy band that continues from the top
 * bar, edge to edge with rounded bottom corners. On wider screens it's just the
 * big title on the gradient, since the sidebar already gives the page a frame.
 */
export function PageHeader({ title, actions, children, className }: PageHeaderProps) {
  return (
    <div
      className={cn(
        // Phone: cancel <main>'s padding so the band reaches the screen edges
        '-mx-4 -mt-4 mb-5 flex flex-col gap-3.5 rounded-b-[28px] bg-toppfelt px-5 pt-1 pb-5',
        'md:mx-0 md:mt-0 md:mb-6 md:rounded-none md:bg-transparent md:p-0',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-extrabold tracking-tight md:text-[2.5rem]">{title}</h1>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}
