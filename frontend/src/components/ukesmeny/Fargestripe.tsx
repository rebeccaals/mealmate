import { useState } from 'react'
import { Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface StripeDag {
  /** "Ma", "Ti", … */
  kort: string
  /** One entry per måltidstype (Frokost → Kvelds): the kategori's colour classes, or null for faint */
  streker: (string | null)[]
}

interface Props {
  ukeLabel: string
  antallTekst: string
  dager: StripeDag[]
  forklaring: { navn: string; className: string }[]
}

/**
 * The week at a glance (phone): one small bar per måltid, Frokost at the top and
 * Kvelds at the bottom, coloured by the oppskrift's kategori. The ⓘ button opens
 * a speech bubble explaining the colours.
 */
export function Fargestripe({ ukeLabel, antallTekst, dager, forklaring }: Props) {
  const [visForklaring, setVisForklaring] = useState(false)

  return (
    <div className="relative flex flex-col gap-2">
      <span className="text-sm font-bold">{ukeLabel}</span>

      <div className="grid grid-cols-7 gap-1.5" aria-hidden>
        {dager.map((d) => (
          <div key={d.kort} className="flex flex-col gap-[3px]">
            {d.streker.map((farge, i) => (
              <span key={i} className={cn('h-[7px] rounded-full', farge ?? 'bg-white/12')} />
            ))}
            <span className="mt-0.5 text-center text-[10px] font-semibold text-muted-foreground">{d.kort}</span>
          </div>
        ))}
      </div>

      {/* Under the strip: how many måltider are planned, and ⓘ for what the colours mean */}
      <div className="flex items-center justify-end text-sm text-muted-foreground">
        {antallTekst}
        <button
          type="button"
          onClick={() => setVisForklaring((v) => !v)}
          aria-label="Hva betyr fargene?"
          aria-expanded={visForklaring}
          className="-my-2 -mr-2.5 flex size-10 cursor-pointer items-center justify-center rounded-full text-primary hover:bg-accent"
        >
          <Info size={18} aria-hidden />
        </button>
      </div>

      {visForklaring && (
        <div
          role="dialog"
          aria-label="Hva betyr fargene?"
          className="absolute top-full right-0 z-10 mt-1 flex w-64 flex-col gap-2 rounded-2xl border border-white/16 bg-[#2D3478] py-3.5 pr-3.5 pl-4 shadow-[0_10px_30px_rgba(10,12,40,0.5)]"
        >
          <span aria-hidden className="absolute -top-[7px] right-3 size-3 rotate-45 border-t border-l border-white/16 bg-[#2D3478]" />
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold">Én strek per måltid</span>
            <button
              type="button"
              onClick={() => setVisForklaring(false)}
              aria-label="Lukk"
              className="-m-1.5 flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
          {forklaring.map((f) => (
            <span key={f.navn} className="flex items-center gap-2 text-[13px] text-[#E6EAF8]">
              <span className={cn('h-[7px] w-[22px] shrink-0 rounded-full', f.className)} />
              {f.navn}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
