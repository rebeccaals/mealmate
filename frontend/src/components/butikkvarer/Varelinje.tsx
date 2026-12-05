import { AVDELINGER, AVDELINGSNAVN, formatIngrediens, formatMengde, type Avdeling } from '@mealmate/schemas'
import { useVarelinje } from '@/features/butikkvarer/useVarelinje'
import { Select } from '@/components/ui/Input'
import { Tag } from '@/components/ui/Chip'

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
        <Tag>
          {formatMengde(tolket.mengde)} {tolket.enhet !== 'stk' ? tolket.enhet : ''}
        </Tag>
      )}
      {treff ? (
        <Tag className="bg-primary text-primary-foreground">{treff.navn} ✓</Tag>
      ) : (
        <>
          <Tag className="border border-dashed border-white/40 bg-transparent">Ny vare: «{tolket.navn}»</Tag>
          <Select
            value={avdeling ?? ''}
            onChange={(e) => setAvdeling(e.target.value ? (e.target.value as Avdeling) : null)}
            aria-label="Avdeling for ny vare"
            className="h-9 w-auto pl-3 pr-9 text-xs"
          >
            <option value="">Avdeling…</option>
            {AVDELINGER.map((a) => <option key={a} value={a}>{AVDELINGSNAVN[a]}</option>)}
          </Select>
          {forslag.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setTekst(formatIngrediens({ ...tolket, navn: b.navn }))}
              className="h-9 cursor-pointer rounded-full border border-input px-3 text-xs font-bold transition-colors hover:bg-accent"
            >
              {b.navn}
            </button>
          ))}
        </>
      )}
    </div>
  )
}
