import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './Button'

interface SheetProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  children: ReactNode
  className?: string
  /** On a wide screen: a dialog in the middle of the screen instead of a panel on the right (for
   * short questions like "Vi har laget dette"). On a phone it's still a sheet from the bottom */
  midtstilt?: boolean
}

/**
 * A panel on top of the page: slides up from the bottom on a phone, and sits
 * on the right-hand side on a wider screen (md and up). Closes on the ✕ button,
 * a tap on the dark backdrop, or Escape. `midtstilt` puts it in the middle on a wide screen.
 */
export function Sheet({ open, onClose, title, children, className, midtstilt = false }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  // Keep the latest onClose in a ref, so the effect below only runs when the
  // sheet opens or closes — not every time the parent passes a new function
  // (which would otherwise steal focus from a field inside the sheet).
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    // Move focus into the panel, and stop the page behind it from scrolling
    panelRef.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50">
      {/* Darker behind a dialog in the middle, so its edge stands out from the page */}
      <div className={cn('absolute inset-0 bg-[#0A0C28]/55', midtstilt && 'md:bg-[#0A0C28]/75')} onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col gap-4 overflow-y-auto bg-panel px-5 pt-2 pb-[max(1.75rem,env(safe-area-inset-bottom))]',
          'rounded-t-[28px] focus:outline-none',
          midtstilt
            ? 'md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-[460px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[28px] md:px-6 md:pt-6 md:border md:border-white/20 md:shadow-[0_24px_70px_rgba(0,0,0,0.55)]'
            : 'md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[420px] md:rounded-none md:px-6 md:pt-7',
          className,
        )}
      >
        <div className="mx-auto h-1.5 w-10 shrink-0 rounded-full bg-white/30 md:hidden" aria-hidden />
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-2xl font-extrabold">
            {title}
          </h2>
          <Button variant="secondary" size="icon" onClick={onClose} aria-label="Lukk" className="-mr-1.5">
            <X size={18} />
          </Button>
        </div>
        {children}
      </div>
    </div>
  )
}
