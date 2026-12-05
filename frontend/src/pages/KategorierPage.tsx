import { useState, type FormEvent } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { KATEGORI_FARGER as PALETT, MAKS_KATEGORIER, type KategoriFarge, type KategoriListeItem } from '@mealmate/schemas'
import {
  useCreateKategoriMutation,
  useDeleteKategoriMutation,
  useGetKategorierQuery,
  useUpdateKategoriMutation,
} from '@/features/kategorier/kategorierApi'
import { KATEGORI_FARGER } from '@/lib/kategoriFarger'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { SkeletonList } from '@/components/ui/Skeleton'

// The API sends a plain-text reason with 409 Conflict (e.g. "the colour is taken")
function feilmelding(error: unknown, fallback: string): string {
  const data = (error as { data?: unknown })?.data
  return typeof data === 'string' ? data : fallback
}

// One kategori: colour square (tap to choose another colour), name (saved when you leave the
// field or press Enter) and delete.
function KategoriRad({ kategori, brukteFarger }: { kategori: KategoriListeItem; brukteFarger: Set<KategoriFarge> }) {
  const [navn, setNavn] = useState(kategori.navn)
  const [velgFarge, setVelgFarge] = useState(false)
  const [feil, setFeil] = useState('')
  const [oppdater, { isLoading: lagrer }] = useUpdateKategoriMutation()
  const [slett, { isLoading: sletter }] = useDeleteKategoriMutation()

  const lagre = async (endring: { navn?: string; farge?: KategoriFarge }) => {
    setFeil('')
    try {
      await oppdater({ id: kategori.id, body: { navn: endring.navn ?? kategori.navn, farge: endring.farge } }).unwrap()
    } catch (e) {
      setFeil(feilmelding(e, 'Klarte ikke å lagre'))
      setNavn(kategori.navn)
    }
  }

  const lagreNavn = () => {
    const nytt = navn.trim()
    if (!nytt) setNavn(kategori.navn)
    else if (nytt !== kategori.navn) lagre({ navn: nytt })
  }

  const handleSlett = async () => {
    const antall = kategori.antallMåltider
    const spørsmål = antall > 0
      ? `Slette «${kategori.navn}»? ${antall} ${antall === 1 ? 'måltid mister' : 'måltider mister'} kategorien, men selve måltidene beholdes.`
      : `Slette «${kategori.navn}»?`
    if (!confirm(spørsmål)) return
    try {
      await slett(kategori.id).unwrap()
    } catch (e) {
      setFeil(feilmelding(e, 'Klarte ikke å slette'))
    }
  }

  return (
    <Card className="flex flex-col gap-3 p-2.5">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setVelgFarge((v) => !v)}
          aria-expanded={velgFarge}
          aria-label={`Bytt farge for ${kategori.navn} (nå ${KATEGORI_FARGER[kategori.farge].navn})`}
          className={cn(
            'size-11 shrink-0 cursor-pointer rounded-[14px] border-2 border-white/35 transition-transform hover:scale-105',
            KATEGORI_FARGER[kategori.farge].className,
          )}
        />
        <Input
          value={navn}
          onChange={(e) => setNavn(e.target.value)}
          onBlur={lagreNavn}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          maxLength={100}
          aria-label="Navn på kategori"
          disabled={lagrer}
          className="h-11 flex-1 font-semibold"
        />
        <Button variant="ghost" size="icon" onClick={handleSlett} disabled={sletter} aria-label={`Slett ${kategori.navn}`} className="text-muted-foreground hover:text-destructive">
          <Trash2 size={18} />
        </Button>
      </div>

      {velgFarge && (
        <div className="flex flex-wrap gap-2 px-0.5 pb-1" role="group" aria-label="Velg farge">
          {PALETT.map((farge) => {
            const valgt = farge === kategori.farge
            const opptatt = !valgt && brukteFarger.has(farge)
            return (
              <button
                key={farge}
                type="button"
                onClick={() => lagre({ farge }).then(() => setVelgFarge(false))}
                disabled={opptatt || lagrer}
                aria-pressed={valgt}
                aria-label={`${KATEGORI_FARGER[farge].navn}${opptatt ? ' (brukt av en annen kategori)' : ''}`}
                className={cn(
                  'size-11 cursor-pointer rounded-full transition-transform hover:scale-105 disabled:cursor-default disabled:opacity-25 disabled:hover:scale-100',
                  KATEGORI_FARGER[farge].className,
                  valgt ? 'border-[3px] border-white shadow-[0_0_0_2px_#1B1E48]' : 'border-2 border-white/25',
                )}
              />
            )
          })}
        </div>
      )}

      {kategori.antallMåltider > 0 && !feil && (
        <p className="px-1 text-xs text-muted-foreground">
          Brukes av {kategori.antallMåltider} {kategori.antallMåltider === 1 ? 'måltid' : 'måltider'}
        </p>
      )}
      {feil && <p className="px-1 text-sm text-destructive">{feil}</p>}
    </Card>
  )
}

export default function KategorierPage() {
  const { data: kategorier = [], isLoading } = useGetKategorierQuery()
  const [opprett, { isLoading: oppretter }] = useCreateKategoriMutation()
  const [nyttNavn, setNyttNavn] = useState('')
  const [feil, setFeil] = useState('')

  const brukteFarger = new Set(kategorier.map((k) => k.farge))
  // At most five kategorier, so the colours stay easy to tell apart
  const fullt = kategorier.length >= MAKS_KATEGORIER || PALETT.every((f) => brukteFarger.has(f))

  const handleLeggTil = async (e: FormEvent) => {
    e.preventDefault()
    const navn = nyttNavn.trim()
    if (!navn) return
    setFeil('')
    try {
      // No farge: the backend gives it the first free colour
      await opprett({ navn }).unwrap()
      setNyttNavn('')
    } catch (err) {
      setFeil(feilmelding(err, 'Klarte ikke å opprette kategorien'))
    }
  }

  return (
    <div className="mx-auto md:max-w-2xl">
      <PageHeader title="Kategorier">
        <p className="text-sm leading-relaxed text-muted-foreground">
          Kategorier settes på måltider i ukesmenyen, f.eks. hvordan de lages: «Mealprep», «Fra fryseren». Fargen viser dem i ukesmenyen. Trykk på fargen for å bytte. Dere kan ha opptil {MAKS_KATEGORIER} kategorier, og hver farge kan brukes av én av dem.
        </p>
      </PageHeader>

      {isLoading && <SkeletonList rows={5} />}

      <div className="flex flex-col gap-2.5">
        {kategorier.map((k) => (
          // key includes name and colour so the row's local state resets after a save
          <KategoriRad key={`${k.id}-${k.navn}-${k.farge}`} kategori={k} brukteFarger={brukteFarger} />
        ))}
      </div>

      {!isLoading && kategorier.length === 0 && (
        <p className="mt-6 text-center text-muted-foreground">Ingen kategorier ennå. Lag den første under.</p>
      )}

      <form onSubmit={handleLeggTil} className="mt-5 flex flex-col gap-2">
        <div className="flex gap-2">
          <Input
            value={nyttNavn}
            onChange={(e) => setNyttNavn(e.target.value)}
            placeholder="Ny kategori, f.eks. «Mealprep»"
            aria-label="Ny kategori"
            maxLength={100}
            disabled={fullt}
            className="flex-1"
          />
          <Button type="submit" variant="primary" disabled={fullt || oppretter || !nyttNavn.trim()} className="h-12">
            <Plus size={18} aria-hidden />
            Legg til
          </Button>
        </div>
        <p className="px-1 text-sm text-muted-foreground">
          {fullt
            ? `Dere har ${kategorier.length} av maks ${MAKS_KATEGORIER} kategorier. Slett en for å lage en ny.`
            : `${kategorier.length} av maks ${MAKS_KATEGORIER} kategorier.`}
        </p>
        {feil && <p className="px-1 text-sm text-destructive">{feil}</p>}
      </form>
    </div>
  )
}
