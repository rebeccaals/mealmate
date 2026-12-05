import { summerMengder, type Lagervare } from '@mealmate/schemas'
import { erUtløpt, formatBestFør, lagtInnTekst } from '@/lib/matlager'
import { cn } from '@/lib/utils'

/** One lagervare as a row: name and amount, and how long it's been there / best før. Tap to edit. */
export default function LagervareRad({ lagervare, onVelg }: { lagervare: Lagervare; onVelg: () => void }) {
  const mengde = summerMengder([lagervare])
  const utløpt = lagervare.bestFør !== null && erUtløpt(lagervare.bestFør)

  return (
    <li className="border-b last:border-b-0">
      <button type="button" onClick={onVelg} className="flex min-h-14 w-full min-w-0 cursor-pointer items-center gap-3 py-2 text-left">
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <span className="font-semibold">{lagervare.navn}</span>
          <span className="truncate text-xs text-muted-foreground">
            {lagtInnTekst(lagervare.lagtInn)}
            {lagervare.bestFør && (
              <span className={cn(utløpt && 'font-semibold text-amber-400')}>
                {' · '}best før {formatBestFør(lagervare.bestFør)}
              </span>
            )}
          </span>
        </span>
        {mengde && <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{mengde}</span>}
      </button>
    </li>
  )
}
