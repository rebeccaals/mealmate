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
}

/**
 * A panel on top of the page: slides up from the bottom on a phone, and sits
 * on the right-hand side on a wider screen (md and up). Closes on the ✕ button,
 * a tap on the dark backdrop, or Escape.
 */
export function Sheet({ open, onClose, title, children, className }: SheetProps) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    // Move focus into the panel, and stop the page behind it from scrolling
    panelRef.current?.focus()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-[#0A0C28]/55" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col gap-4 overflow-y-auto bg-panel px-5 pt-2 pb-7 safe-area-bottom',
          'rounded-t-[28px] focus:outline-none',
          'md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[420px] md:rounded-none md:px-6 md:pt-7',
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
