import { useMemo, useState } from 'react'
import { AlertTriangle, ChevronLeft, ChevronRight, Plus, ShoppingCart, Users } from 'lucide-react'
import { harAvvik, STANDARD_PORSJONER, type DayOfWeek, type Måltidstype, type MåltidResponse } from '@mealmate/schemas'
import { useGetUkesmenyQuery } from '@/features/ukesmeny/ukesmenyApi'
import { useGetHandlelisteQuery, useLeggTilMåltiderMutation } from '@/features/handleliste/handlelisteApi'
import { DAGNAVN } from '@/lib/dager'
import { useGetOppskrifterQuery } from '@/features/oppskrifter/oppskrifterApi'
import MåltidPanel from '@/components/ukesmeny/MåltidPanel'
import { SkeletonList } from '@/components/ui/Skeleton'

const DAGER: DayOfWeek[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const MÅLTIDSTYPER: Måltidstype[] = ['Frokost', 'Lunsj', 'Middag', 'Kvelds']

function getMandagIUken(dato: Date): Date {
  const d = new Date(dato)
  const dag = d.getDay()
  const diff = dag === 0 ? -6 : 1 - dag
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function formatUkestart(dato: Date): string {
  const year = dato.getFullYear()
  const month = String(dato.getMonth() + 1).padStart(2, '0')
  const day = String(dato.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatUkeLabel(mandag: Date): string {
  const søndag = new Date(mandag)
  søndag.setDate(søndag.getDate() + 6)
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  return `${mandag.toLocaleDateString('nb-NO', opts)} – ${søndag.toLocaleDateString('nb-NO', opts)}`
}

// What a filled måltid shows in the grid: first oppskrift (+ how many more), or the notat,
// and whether it's in the handleliste (⚠ if something already bought no longer matches)
function MåltidInnhold({ måltid, avvik }: { måltid: MåltidResponse; avvik: boolean }) {
  const [første, ...resten] = måltid.oppskrifter
  const visPorsjoner = første && måltid.porsjoner !== STANDARD_PORSJONER
  return (
    <span className="block leading-tight">
      {første ? (
        <span className="line-clamp-2">{første.tittel}</span>
      ) : (
        <span className="line-clamp-2 italic text-muted-foreground">{måltid.notat}</span>
      )}
      {(resten.length > 0 || visPorsjoner || måltid.iHandlelisten) && (
        <span className="mt-0.5 flex items-center gap-1 text-[10px] text-muted-foreground">
          {resten.length > 0 && <span>+{resten.length}</span>}
          {måltid.iHandlelisten && (
            <span className={`flex items-center ${avvik ? 'text-amber-600 dark:text-amber-400' : ''}`} title={avvik ? 'Noe som er kjøpt stemmer ikke lenger' : 'I handlelisten'}>
              <ShoppingCart size={9} />
              {avvik && <AlertTriangle size={9} />}
            </span>
          )}
          {visPorsjoner && (
            <span className="flex items-center gap-0.5">
              <Users size={9} />
              {måltid.porsjoner}
            </span>
          )}
        </span>
      )}
    </span>
  )
}

type ValgtMåltid = { dag: DayOfWeek; måltidstype: Måltidstype }

export default function UkesmenyPage() {
  const [ukeMandag, setUkeMandag] = useState(() => getMandagIUken(new Date()))
  const [valgt, setValgt] = useState<ValgtMåltid | null>(null)
  // Days picked by tapping their headers; none picked = the whole week
  const [valgteDager, setValgteDager] = useState<DayOfWeek[]>([])

  const ukestart = formatUkestart(ukeMandag)
  const { data: ukesmeny, isLoading } = useGetUkesmenyQuery(ukestart)
  const { data: oppskrifter = [] } = useGetOppskrifterQuery()
  const { data: handleliste } = useGetHandlelisteQuery()
  const [leggTilMåltider, { isLoading: leggerTil }] = useLeggTilMåltiderMutation()

  // Måltider with an avkrysset vare whose need has changed since it was bought
  const måltiderMedAvvik = useMemo(() => {
    const ider = new Set<string>()
    handleliste?.varer.filter(harAvvik).forEach((v) => v.kilder.forEach((k) => k.måltidId && ider.add(k.måltidId)))
    return ider
  }, [handleliste])

  // What "Legg i handlelisten" would add: måltider in the chosen days that have oppskrifter and aren't added yet
  const åLeggeTil = (ukesmeny?.måltider ?? []).filter((m) =>
    (valgteDager.length === 0 || valgteDager.includes(m.dag)) && m.oppskrifter.length > 0 && !m.iHandlelisten)

  const toggleDag = (dag: DayOfWeek) =>
    setValgteDager((d) => (d.includes(dag) ? d.filter((x) => x !== dag) : [...d, dag]))

  const måltidMap = useMemo(() => {
    const map = new Map<string, MåltidResponse>()
    ukesmeny?.måltider.forEach((m) => map.set(`${m.dag}-${m.måltidstype}`, m))
    return map
  }, [ukesmeny?.måltider])

  const valgtMåltid = valgt
    ? måltidMap.get(`${valgt.dag}-${valgt.måltidstype}`)
    : undefined

  const flyttUke = (dager: number) => {
    setUkeMandag((d) => { const n = new Date(d); n.setDate(n.getDate() + dager); return n })
    setValgteDager([])
  }

  const handleLeggTil = async () => {
    await leggTilMåltider(åLeggeTil.map((m) => m.id)).unwrap()
    setValgteDager([])
  }

  return (
    <div className="space-y-4">
      {/* Ukenavigasjon */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => flyttUke(-7)}
          aria-label="Forrige uke"
          className="p-1.5 rounded-md hover:bg-accent transition-colors"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="text-sm font-medium">{formatUkeLabel(ukeMandag)}</span>
        <button
          onClick={() => flyttUke(7)}
          aria-label="Neste uke"
          className="p-1.5 rounded-md hover:bg-accent transition-colors"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Rutenett */}
      {isLoading ? (
        <SkeletonList rows={4} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="w-16" />
                {DAGER.map((dag) => (
                  <th key={dag} className="pb-2 px-0.5">
                    <button
                      onClick={() => toggleDag(dag)}
                      aria-pressed={valgteDager.includes(dag)}
                      title="Velg dagen for handlelisten"
                      className={`w-full rounded-md py-0.5 font-medium transition-colors ${
                        valgteDager.includes(dag) ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'
                      }`}
                    >
                      {DAGNAVN[dag].slice(0, 3)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MÅLTIDSTYPER.map((måltidstype) => (
                <tr key={måltidstype}>
                  <td className="text-muted-foreground font-medium pr-2 py-1 whitespace-nowrap">
                    {måltidstype}
                  </td>
                  {DAGER.map((dag) => {
                    const måltid = måltidMap.get(`${dag}-${måltidstype}`)
                    const erValgt = valgt?.dag === dag && valgt?.måltidstype === måltidstype
                    return (
                      <td key={dag} className="px-0.5 py-1">
                        <button
                          onClick={() => setValgt({ dag, måltidstype })}
                          className={`w-full min-h-12 rounded-md border text-left p-1.5 transition-colors ${
                            erValgt
                              ? 'border-primary bg-primary/10'
                              : måltid
                              ? 'border-border bg-card hover:bg-accent'
                              : 'border-dashed border-border hover:border-primary hover:bg-accent'
                          }`}
                        >
                          {måltid ? (
                            <MåltidInnhold måltid={måltid} avvik={måltiderMedAvvik.has(måltid.id)} />
                          ) : (
                            <Plus size={12} className="text-muted-foreground m-auto" />
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Legg i handlelisten: the whole week, or the days picked above */}
      {!isLoading && (
        <div className="flex items-center gap-3">
          <button
            onClick={handleLeggTil}
            disabled={leggerTil || åLeggeTil.length === 0}
            className="flex items-center gap-1.5 rounded-md bg-primary text-primary-foreground px-3 py-1.5 text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            <ShoppingCart size={14} />
            {valgteDager.length === 0
              ? 'Legg uken i handlelisten'
              : `Legg ${valgteDager.length === 1 ? DAGNAVN[valgteDager[0]].toLowerCase() : `${valgteDager.length} dager`} i handlelisten`}
          </button>
          <span className="text-xs text-muted-foreground">
            {åLeggeTil.length === 0 ? 'Alt er lagt til' : `${åLeggeTil.length} ${åLeggeTil.length === 1 ? 'måltid' : 'måltider'}`}
          </span>
        </div>
      )}

      {/* Panel for valgt måltid. key resets the panel's local state when another måltid is chosen */}
      {valgt && (
        <MåltidPanel
          key={`${ukestart}-${valgt.dag}-${valgt.måltidstype}`}
          ukestart={ukestart}
          dag={valgt.dag}
          dagnavn={DAGNAVN[valgt.dag]}
          måltidstype={valgt.måltidstype}
          måltid={valgtMåltid}
          alleOppskrifter={oppskrifter}
          onClose={() => setValgt(null)}
        />
      )}
    </div>
  )
}
