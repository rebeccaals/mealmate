import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm, useFieldArray, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { skipToken } from '@reduxjs/toolkit/query/react'
import { Plus, Trash2, ChevronUp, ChevronDown } from 'lucide-react'
import { useGetOppskriftQuery, useCreateOppskriftMutation, useUpdateOppskriftMutation } from '@/features/oppskrifter/oppskrifterApi'
import { useGetKategorierQuery, useCreateKategoriMutation } from '@/features/kategorier/kategorierApi'
import { useGetButikkvarerQuery } from '@/features/butikkvarer/butikkvarerApi'
import {
  AvdelingSchema,
  MAKS_KATEGORIER,
  MÅLTIDSTYPER,
  MåltidstypeSchema,
  finnButikkvare,
  formatIngrediens,
  storForbokstav,
  tolkIngredienslinje,
  type Butikkvare,
  type IngrediensRequest,
} from '@mealmate/schemas'
import IngrediensLinje from './IngrediensLinje'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Input, Textarea } from '@/components/ui/Input'

// Internal schema — steg stored as { value } objects so useFieldArray can track them.
// Transformed to plain strings before sending to the API.
// Ingredienser are free text ("2 ss smør, myk"), interpreted on submit by tolkIngredienslinje.
const optionalInt = z.union([z.number().int().nonnegative(), z.nan()])
  .transform((v) => (typeof v === 'number' && !isNaN(v) ? v : undefined))
  .optional()

const FormSchema = z.object({
  tittel: z.string().min(1, 'Tittel må fylles ut'),
  beskrivelse: z.string().optional(),
  porsjoner: z.number({ invalid_type_error: 'Må fylles ut' }).int().positive('Minst 1'),
  forberedelsestidMinutter: optionalInt,
  tilberedningstidMinutter: optionalInt,
  ingredienser: z.array(z.object({
    tekst: z.string(),
    // Only used when the line's butikkvare doesn't exist yet
    avdeling: AvdelingSchema.nullable(),
  }))
    .superRefine((linjer, ctx) => {
      linjer.forEach((l, index) => {
        if (l.tekst.trim() && !tolkIngredienslinje(l.tekst).navn) {
          ctx.addIssue({ code: 'custom', path: [index, 'tekst'], message: 'Mangler vare, f.eks. «2 ss smør»' })
        }
      })
    })
    .refine((linjer) => linjer.some((l) => l.tekst.trim()), 'Legg til minst én ingrediens'),
  steg: z.array(z.object({
    value: z.string().min(1, 'Steget kan ikke være tomt'),
  })).min(1, 'Legg til minst ett steg'),
  kategoriIder: z.array(z.string()),
  måltidstyper: z.array(MåltidstypeSchema),
})

type FormValues = z.infer<typeof FormSchema>

// An existing butikkvare is referred to by its exact stored name; a new one gets a capital
// first letter and the chosen avdeling.
function tilIngrediensRequest(tekst: string, avdeling: IngrediensRequest['avdeling'], butikkvarer: Butikkvare[]): IngrediensRequest {
  const tolket = tolkIngredienslinje(tekst)
  const treff = finnButikkvare(tolket.navn, butikkvarer)
  return {
    butikkvareNavn: treff?.navn ?? storForbokstav(tolket.navn),
    avdeling: treff ? null : avdeling,
    mengde: tolket.mengde,
    enhet: tolket.enhet,
    merknad: tolket.merknad,
  }
}

const errorClass = 'text-sm text-destructive mt-1'
const labelClass = 'flex flex-col gap-1.5 text-sm font-bold'
const seksjonTittel = 'text-[1.375rem] font-extrabold'

export default function OppskriftForm() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  const { data: existing } = useGetOppskriftQuery(id ?? skipToken)
  const { data: alleKategorier = [] } = useGetKategorierQuery()
  const [createOppskrift] = useCreateOppskriftMutation()
  const [updateOppskrift] = useUpdateOppskriftMutation()
  const [createKategori] = useCreateKategoriMutation()

  const [nyKategoriNavn, setNyKategoriNavn] = useState('')
  const [kategoriError, setKategoriError] = useState('')

  const { register, control, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      tittel: '',
      beskrivelse: '',
      porsjoner: 2,
      ingredienser: [{ tekst: '', avdeling: null }],
      steg: [{ value: '' }],
      kategoriIder: [],
      måltidstyper: [],
    },
  })

  const { fields: ingrediensFields, append: appendIngrediens, insert: insertIngredienser, remove: removeIngrediens } = useFieldArray({ control, name: 'ingredienser' })
  const ingredienser = useWatch({ control, name: 'ingredienser' })
  const { data: butikkvarer = [] } = useGetButikkvarerQuery()
  const { fields: stegFields, append: appendSteg, remove: removeSteg, move: moveSteg } = useFieldArray({ control, name: 'steg' })

  const valgteKategoriIder = watch('kategoriIder')
  const valgteMåltidstyper = watch('måltidstyper')

  // Populate form when editing an existing oppskrift
  useEffect(() => {
    if (existing) {
      reset({
        tittel: existing.tittel,
        beskrivelse: existing.beskrivelse ?? '',
        porsjoner: existing.porsjoner,
        forberedelsestidMinutter: existing.forberedelsestidMinutter ?? undefined,
        tilberedningstidMinutter: existing.tilberedningstidMinutter ?? undefined,
        ingredienser: existing.ingredienser.map((i) => ({ tekst: formatIngrediens(i), avdeling: null })),
        steg: existing.steg.map((value) => ({ value })),
        kategoriIder: existing.kategorier.map((k) => k.id),
        måltidstyper: existing.måltidstyper,
      })
    }
  }, [existing, reset])

  const toggleKategori = (kategoriId: string) => {
    if (valgteKategoriIder.includes(kategoriId)) {
      setValue('kategoriIder', valgteKategoriIder.filter((id) => id !== kategoriId))
    } else {
      setValue('kategoriIder', [...valgteKategoriIder, kategoriId])
    }
  }

  // Kept in the fixed order (Frokost → Snack) whatever order they're tapped in
  const toggleMåltidstype = (type: (typeof MÅLTIDSTYPER)[number]) =>
    setValue(
      'måltidstyper',
      MÅLTIDSTYPER.filter((t) => (t === type ? !valgteMåltidstyper.includes(t) : valgteMåltidstyper.includes(t))),
    )

  const handleAddKategori = async () => {
    const navn = nyKategoriNavn.trim()
    if (!navn) return
    try {
      const opprettet = await createKategori({ navn }).unwrap()
      setValue('kategoriIder', [...valgteKategoriIder, opprettet.id])
      setNyKategoriNavn('')
      setKategoriError('')
    } catch (e) {
      // The backend explains a 409 (e.g. "maks 5 kategorier") in plain text
      const data = (e as { data?: unknown })?.data
      setKategoriError(typeof data === 'string' ? data : 'Klarte ikke å opprette kategorien')
    }
  }

  const onSubmit = async (data: FormValues) => {
    const payload = {
      tittel: data.tittel,
      beskrivelse: data.beskrivelse || undefined,
      porsjoner: data.porsjoner,
      forberedelsestidMinutter: data.forberedelsestidMinutter,
      tilberedningstidMinutter: data.tilberedningstidMinutter,
      ingredienser: data.ingredienser
        .filter((l) => l.tekst.trim())
        .map((l) => tilIngrediensRequest(l.tekst, l.avdeling, butikkvarer)),
      steg: data.steg.map((s) => s.value),
      kategoriIder: data.kategoriIder,
      måltidstyper: data.måltidstyper,
    }

    if (isEdit && id) {
      await updateOppskrift({ id, body: payload }).unwrap()
      navigate(`/oppskrifter/${id}`)
    } else {
      const opprettet = await createOppskrift(payload).unwrap()
      navigate(`/oppskrifter/${opprettet.id}`)
    }
  }

  return (
    <div className="pb-8">
      <PageHeader
        title={isEdit ? 'Rediger oppskrift' : 'Ny oppskrift'}
        actions={
          <Button variant="ghost" onClick={() => navigate(isEdit ? `/oppskrifter/${id}` : '/oppskrifter')}>
            Avbryt
          </Button>
        }
      />

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-7 md:max-w-3xl">
        {/* Basic fields */}
        <div className="flex flex-col gap-4">
          <label className={labelClass}>
            Tittel *
            <Input className="font-normal" {...register('tittel')} />
            {errors.tittel && <span className={errorClass}>{errors.tittel.message}</span>}
          </label>

          <label className={labelClass}>
            Beskrivelse
            <Textarea className="min-h-0 resize-none font-normal" rows={2} {...register('beskrivelse')} />
          </label>

          <div className="grid grid-cols-3 gap-3">
            <label className={labelClass}>
              Porsjoner *
              <Input type="number" min={1} inputMode="numeric" className="font-normal" {...register('porsjoner', { valueAsNumber: true })} />
              {errors.porsjoner && <span className={errorClass}>{errors.porsjoner.message}</span>}
            </label>
            <label className={labelClass}>
              Forberedelse (min)
              <Input type="number" min={0} inputMode="numeric" className="font-normal" {...register('forberedelsestidMinutter', { valueAsNumber: true })} />
            </label>
            <label className={labelClass}>
              Tilberedning (min)
              <Input type="number" min={0} inputMode="numeric" className="font-normal" {...register('tilberedningstidMinutter', { valueAsNumber: true })} />
            </label>
          </div>
        </div>

        {/* Ingredienser */}
        <section className="flex flex-col gap-2">
          <h2 className={seksjonTittel}>Ingredienser *</h2>
          <p className="text-sm text-muted-foreground">
            Skriv én ingrediens per linje, f.eks. «2 ss smør» eller «1 løk, finhakket». Enter gir ny linje.
          </p>
          {errors.ingredienser?.root && <p className={errorClass}>{errors.ingredienser.root.message}</p>}
          {errors.ingredienser?.message && <p className={errorClass}>{errors.ingredienser.message}</p>}
          <Card className="flex flex-col gap-3 p-3">
            {ingrediensFields.map((field, index) => (
              <IngrediensLinje
                key={field.id}
                tekst={ingredienser?.[index]?.tekst ?? ''}
                avdeling={ingredienser?.[index]?.avdeling ?? null}
                butikkvarer={butikkvarer}
                register={register(`ingredienser.${index}.tekst`)}
                error={errors.ingredienser?.[index]?.tekst?.message}
                kanFjernes={ingrediensFields.length > 1}
                onTekst={(tekst) => setValue(`ingredienser.${index}.tekst`, tekst, { shouldValidate: Boolean(errors.ingredienser) })}
                onAvdeling={(avdeling) => setValue(`ingredienser.${index}.avdeling`, avdeling)}
                onFjern={() => removeIngrediens(index)}
                onNyLinje={() => insertIngredienser(index + 1, { tekst: '', avdeling: null })}
                onLimInnFlere={([første, ...resten]) => {
                  setValue(`ingredienser.${index}.tekst`, første)
                  insertIngredienser(index + 1, resten.map((tekst) => ({ tekst, avdeling: null })))
                }}
              />
            ))}
            <Button variant="ghost" onClick={() => appendIngrediens({ tekst: '', avdeling: null })} className="self-start px-3 text-primary">
              <Plus size={16} aria-hidden /> Legg til ingrediens
            </Button>
          </Card>
        </section>

        {/* Steg */}
        <section className="flex flex-col gap-2">
          <h2 className={seksjonTittel}>Fremgangsmåte *</h2>
          {errors.steg?.message && <p className={errorClass}>{errors.steg.message}</p>}
          <Card className="flex flex-col gap-3 p-3">
            {stegFields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-3">
                <span className="mt-2.5 flex size-[34px] shrink-0 items-center justify-center rounded-full bg-primary font-display font-extrabold text-primary-foreground">
                  {index + 1}
                </span>
                <div className="flex flex-1 flex-col gap-1">
                  <Textarea
                    className="min-h-0 resize-none"
                    rows={2}
                    placeholder={`Steg ${index + 1}`}
                    aria-label={`Steg ${index + 1}`}
                    {...register(`steg.${index}.value`)}
                  />
                  {errors.steg?.[index]?.value && <p className={errorClass}>{errors.steg[index].value.message}</p>}
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" onClick={() => moveSteg(index, index - 1)} disabled={index === 0} aria-label={`Flytt steg ${index + 1} opp`} className="text-muted-foreground">
                      <ChevronUp size={18} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => moveSteg(index, index + 1)} disabled={index === stegFields.length - 1} aria-label={`Flytt steg ${index + 1} ned`} className="text-muted-foreground">
                      <ChevronDown size={18} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => removeSteg(index)} disabled={stegFields.length === 1} aria-label={`Fjern steg ${index + 1}`} className="text-muted-foreground hover:text-destructive">
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            <Button variant="ghost" onClick={() => appendSteg({ value: '' })} className="self-start px-3 text-primary">
              <Plus size={16} aria-hidden /> Legg til steg
            </Button>
          </Card>
        </section>

        {/* Måltidstyper: which kinds of meal it suits — as many as fit, or none */}
        <section className="flex flex-col gap-3">
          <h2 className={seksjonTittel}>Passer til</h2>
          <p className="-mt-1 text-sm text-muted-foreground">Velg alle måltidene oppskriften passer til, f.eks. både frokost og kvelds.</p>
          <div className="flex flex-wrap gap-2">
            {MÅLTIDSTYPER.map((t) => (
              <Chip key={t} selected={valgteMåltidstyper.includes(t)} onClick={() => toggleMåltidstype(t)}>
                {t}
              </Chip>
            ))}
          </div>
        </section>

        {/* Kategorier */}
        <section className="flex flex-col gap-3">
          <h2 className={seksjonTittel}>Kategorier</h2>
          <p className="-mt-1 text-sm text-muted-foreground">Vises i ukesmenyen, f.eks. hvordan måltidet lages: «Mealprep» eller «Fra fryseren».</p>
          {alleKategorier.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {alleKategorier.map((k) => (
                <Chip key={k.id} selected={valgteKategoriIder.includes(k.id)} onClick={() => toggleKategori(k.id)}>
                  {k.navn}
                </Chip>
              ))}
            </div>
          )}
          {alleKategorier.length >= MAKS_KATEGORIER ? (
            <p className="text-sm text-muted-foreground">
              Dere har {MAKS_KATEGORIER} kategorier, som er maks. Endre dem under Kategorier i menyen.
            </p>
          ) : (
            <div className="flex gap-2 md:max-w-md">
              <Input
                type="text"
                placeholder="Ny kategori…"
                aria-label="Ny kategori"
                value={nyKategoriNavn}
                onChange={(e) => setNyKategoriNavn(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddKategori() } }}
                className="flex-1"
              />
              <Button onClick={handleAddKategori} className="h-12">
                Legg til
              </Button>
            </div>
          )}
          {kategoriError && <p className={errorClass}>{kategoriError}</p>}
        </section>

        <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full md:w-auto md:self-start">
          {isSubmitting ? 'Lagrer…' : isEdit ? 'Lagre endringer' : 'Opprett oppskrift'}
        </Button>
      </form>
    </div>
  )
}
