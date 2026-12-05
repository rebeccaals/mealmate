import type { ClipboardEvent, KeyboardEvent } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import { Check, Trash2 } from 'lucide-react'
import {
  AVDELINGER,
  AVDELINGSNAVN,
  finnButikkvare,
  foreslåButikkvarer,
  formatIngrediens,
  formatMengde,
  tolkIngredienslinje,
  type Avdeling,
  type Butikkvare,
} from '@mealmate/schemas'
import { Button } from '@/components/ui/Button'
import { Tag } from '@/components/ui/Chip'
import { cn } from '@/lib/utils'
import { Input, Select } from '@/components/ui/Input'

// Every piece in the row under the field (amount, vare, avdeling, suggestions) is the same size:
// 36 px high, the same padding and a 1 px border (transparent where there's none to see)
const DEL = 'inline-flex h-9 items-center rounded-full border border-transparent px-3 py-0 text-xs font-bold'

interface Props {
  tekst: string
  avdeling: Avdeling | null
  butikkvarer: Butikkvare[]
  register: UseFormRegisterReturn
  error?: string
  kanFjernes: boolean
  onTekst: (tekst: string) => void
  onAvdeling: (avdeling: Avdeling | null) => void
  onFjern: () => void
  /** Enter: start a new line below */
  onNyLinje: () => void
  /** Pasted text with several lines: first line stays here, the rest become new lines */
  onLimInnFlere: (linjer: string[]) => void
}

// One ingredient written as free text ("2 ss smør, myk"), with what the app understood shown below it
export default function IngrediensLinje({
  tekst, avdeling, butikkvarer, register, error, kanFjernes, onTekst, onAvdeling, onFjern, onNyLinje, onLimInnFlere,
}: Props) {
  const tolket = tolkIngredienslinje(tekst)
  const treff = tolket.navn ? finnButikkvare(tolket.navn, butikkvarer) : undefined
  const forslag = tolket.navn && !treff ? foreslåButikkvarer(tolket.navn, butikkvarer) : []

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      onNyLinje()
    }
  }

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const linjer = e.clipboardData.getData('text').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (linjer.length > 1) {
      e.preventDefault()
      onLimInnFlere(linjer)
    }
  }

  // Swap the typed name for a suggested butikkvare, keeping amount, enhet and merknad
  const brukForslag = (navn: string) => onTekst(formatIngrediens({ ...tolket, navn }))

  return (
    <div>
      <div className="flex items-center gap-1">
        <Input
          {...register}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder="F.eks. 2 ss smør – eller lim inn hele listen"
          aria-label="Ingrediens"
          autoComplete="off"
          className="flex-1"
        />
        <Button
          variant="ghost"
          size="icon"
          onClick={onFjern}
          disabled={!kanFjernes}
          aria-label="Fjern ingrediens"
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 size={16} />
        </Button>
      </div>

      {/* What the app understood: amount, enhet, the butikkvare (✓ known, or new with avdeling), merknad */}
      {tekst.trim() && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-2 text-xs">
          {tolket.mengde !== null && <Tag className={DEL}>{formatMengde(tolket.mengde)}</Tag>}
          {tolket.enhet !== null && <Tag className={DEL}>{tolket.enhet}</Tag>}

          {treff && (
            <Tag className={cn(DEL, 'gap-1 bg-primary text-primary-foreground')}>
              {treff.navn} <Check size={12} aria-hidden />
            </Tag>
          )}

          {!treff && tolket.navn && (
            <>
              <Tag className={cn(DEL, 'border-dashed border-white/40 bg-transparent')}>Ny vare: «{tolket.navn}»</Tag>
              <Select
                value={avdeling ?? ''}
                onChange={(e) => onAvdeling(e.target.value ? (e.target.value as Avdeling) : null)}
                aria-label="Avdeling for ny vare"
                className="h-9 w-auto rounded-full pl-3 pr-9 text-xs"
              >
                <option value="">Avdeling…</option>
                {AVDELINGER.map((a) => (
                  <option key={a} value={a}>{AVDELINGSNAVN[a]}</option>
                ))}
              </Select>
            </>
          )}

          {tolket.merknad && <span className="text-muted-foreground italic">{tolket.merknad}</span>}

          {forslag.length > 0 && (
            <span className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
              Mente du:
              {forslag.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => brukForslag(b.navn)}
                  className={cn(DEL, 'cursor-pointer border-input text-foreground transition-colors hover:bg-accent')}
                >
                  {b.navn}
                </button>
              ))}
            </span>
          )}
        </div>
      )}

      {error && <p className="mt-1 pl-2 text-sm text-destructive">{error}</p>}
    </div>
  )
}
