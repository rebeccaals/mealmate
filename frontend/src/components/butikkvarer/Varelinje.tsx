import { AVDELINGER, AVDELINGSNAVN, formatIngrediens, formatMengde, type Avdeling } from '@mealmate/schemas'
import { useVarelinje } from '@/features/butikkvarer/useVarelinje'
import { Select } from '@/components/ui/Input'
import { Tag } from '@/components/ui/Chip'
import { cn } from '@/lib/utils'

// Every piece in the row under the field (amount, vare, avdeling, suggestions) is the same size:
// 36 px high, the same padding and a 1 px border (transparent where there's none to see)
const DEL = 'inline-flex h-9 items-center rounded-full border border-transparent px-3 py-0 text-xs font-bold'

/**
 * What the line was read as, under the field: the amount, a known butikkvare ✓, or a new one with a
 * choice of avdeling and suggestions to tap. Used on the handleliste and in the matlager.
 */
export function VarelinjeTolkning({ tekst, setTekst, avdeling, setAvdeling }: {
  tekst: string
  setTekst: (tekst: string) => void
  avdeling: Avdeling | null
  setAvdeling: (avdeling: Avdeling | null) => void
}) {
  const { tolket, treff, forslag } = useVarelinje(tekst)
  if (!tolket.navn) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tolket.mengde !== null && (
        <Tag className={DEL}>
          {formatMengde(tolket.mengde)} {tolket.enhet !== 'stk' ? tolket.enhet : ''}
        </Tag>
      )}
      {treff ? (
        <Tag className={cn(DEL, 'bg-primary text-primary-foreground')}>{treff.navn} ✓</Tag>
      ) : (
        <>
          <Tag className={cn(DEL, 'border-dashed border-white/40 bg-transparent')}>Ny vare: «{tolket.navn}»</Tag>
          <Select
            value={avdeling ?? ''}
            onChange={(e) => setAvdeling(e.target.value ? (e.target.value as Avdeling) : null)}
            aria-label="Avdeling for ny vare"
            className="h-9 w-auto rounded-full pl-3 pr-9 text-xs"
          >
            <option value="">Avdeling…</option>
            {AVDELINGER.map((a) => <option key={a} value={a}>{AVDELINGSNAVN[a]}</option>)}
          </Select>
          {forslag.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setTekst(formatIngrediens({ ...tolket, navn: b.navn }))}
              className={cn(DEL, 'cursor-pointer border-input transition-colors hover:bg-accent')}
            >
              {b.navn}
            </button>
          ))}
        </>
      )}
    </div>
  )
}
