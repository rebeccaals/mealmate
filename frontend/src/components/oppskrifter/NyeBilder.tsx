import { useEffect, useMemo, useRef } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'

const MAKS = 10

/**
 * Bilder for an oppskrift that isn't saved yet: picked, ordered and removed here, and uploaded by
 * the form once the oppskrift exists. Looks like BilderEditor (which works on a saved oppskrift).
 */
export default function NyeBilder({ filer, onChange }: { filer: File[]; onChange: (filer: File[]) => void }) {
  const filvelger = useRef<HTMLInputElement>(null)
  // Previews of the picked files, freed again when the list changes
  const urler = useMemo(() => filer.map((f) => URL.createObjectURL(f)), [filer])
  useEffect(() => () => urler.forEach((u) => URL.revokeObjectURL(u)), [urler])

  const flytt = (index: number, retning: -1 | 1) => {
    const ny = [...filer]
    ;[ny[index], ny[index + retning]] = [ny[index + retning], ny[index]]
    onChange(ny)
  }

  return (
    <div className="flex flex-col gap-3">
      {filer.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {urler.map((url, i) => (
            <li key={url} className="flex flex-col gap-1.5">
              <div className="relative">
                <img src={url} alt={`Bilde ${i + 1}`} className="aspect-[4/3] w-full rounded-2xl object-cover" />
                {i === 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-bold text-[#1B1E48]">
                    På kortet
                  </span>
                )}
              </div>
              <div className="flex justify-between">
                <span className="flex">
                  <Button variant="ghost" size="icon" onClick={() => flytt(i, -1)} disabled={i === 0} aria-label={`Flytt bilde ${i + 1} fremover`}>
                    <ChevronLeft size={18} />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => flytt(i, 1)} disabled={i === filer.length - 1} aria-label={`Flytt bilde ${i + 1} bakover`}>
                    <ChevronRight size={18} />
                  </Button>
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onChange(filer.filter((_, j) => j !== i))}
                  aria-label={`Fjern bilde ${i + 1}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={filvelger}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          onChange([...filer, ...[...(e.target.files ?? [])]].slice(0, MAKS))
          e.target.value = ''
        }}
      />
      <Button onClick={() => filvelger.current?.click()} disabled={filer.length >= MAKS} className="self-start">
        <ImagePlus size={18} aria-hidden />
        {filer.length >= MAKS ? `Maks ${MAKS} bilder` : 'Legg til bilder'}
      </Button>
    </div>
  )
}
