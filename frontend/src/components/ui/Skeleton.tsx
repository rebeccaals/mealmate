import { cn } from '@/lib/utils'

/**
 * A softly pulsing placeholder shown while data is loading. Give it the size
 * and shape of what's coming, e.g. <Skeleton className="h-12 rounded-full" />.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-lg bg-white/10', className)} />
}

/** A column of row-shaped skeletons, for lists. Announces "Laster" to screen readers. */
export function SkeletonList({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div role="status" aria-label="Laster" className={cn('flex flex-col gap-2.5', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-14" />
      ))}
    </div>
  )
}
