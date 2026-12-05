import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm, useFieldArray, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { skipToken } from '@reduxjs/toolkit/query/react'
import { Plus, Trash2, ChevronUp, ChevronDown } from 'lucide-react'
import { useGetOppskriftQuery, useCreateOppskriftMutation, useUpdateOppskriftMutation, useLastOppBildeMutation } from '@/features/oppskrifter/oppskrifterApi'
import { forminsk } from '@/lib/bilde'
import { useGetButikkvarerQuery } from '@/features/butikkvarer/butikkvarerApi'
import {
  AvdelingSchema,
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
import BilderEditor from './BilderEditor'
import NyeBilder from './NyeBilder'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Input, Select, Textarea } from '@/components/ui/Input'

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
  // What it makes: porsjoner, or a number of something else ("1 brød"), named in `stykk`
  girStykk: z.boolean(),
  stykk: z.string().max(30, 'Maks 30 tegn'),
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
  måltidstyper: z.array(MåltidstypeSchema),
}).refine((f) => !f.girStykk || f.stykk.trim(), { path: ['stykk'], message: 'Skriv hva den gir, f.eks. «brød»' })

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
  const [createOppskrift] = useCreateOppskriftMutation()
  const [updateOppskrift] = useUpdateOppskriftMutation()
  const [lastOppBilde] = useLastOppBildeMutation()
  // A new oppskrift's bilder, uploaded once it's saved (an existing one's are saved straight away)
  const [nyeBilder, setNyeBilder] = useState<File[]>([])
  const [bildeStatus, setBildeStatus] = useState<string | null>(null)

  const { register, control, handleSubmit, reset, watch, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: {
      tittel: '',
      beskrivelse: '',
      porsjoner: 2,
      girStykk: false,
      stykk: '',
      ingredienser: [{ tekst: '', avdeling: null }],
      steg: [{ value: '' }],
      måltidstyper: [],
    },
  })

  const { fields: ingrediensFields, append: appendIngrediens, insert: insertIngredienser, remove: removeIngrediens } = useFieldArray({ control, name: 'ingredienser' })
  const ingredienser = useWatch({ control, name: 'ingredienser' })
  const { data: butikkvarer = [] } = useGetButikkvarerQuery()
  const { fields: stegFields, append: appendSteg, remove: removeSteg, move: moveSteg } = useFieldArray({ control, name: 'steg' })

  const valgteMåltidstyper = watch('måltidstyper')
  const girStykk = watch('girStykk')

  // Populate form when editing an existing oppskrift
  useEffect(() => {
    if (existing) {
      reset({
        tittel: existing.tittel,
        beskrivelse: existing.beskrivelse ?? '',
        porsjoner: existing.porsjoner,
        girStykk: existing.stykk !== null,
        stykk: existing.stykk ?? '',
        forberedelsestidMinutter: existing.forberedelsestidMinutter ?? undefined,
        tilberedningstidMinutter: existing.tilberedningstidMinutter ?? undefined,
        ingredienser: existing.ingredienser.map((i) => ({ tekst: formatIngrediens(i), avdeling: null })),
        steg: existing.steg.map((value) => ({ value })),
        måltidstyper: existing.måltidstyper,
      })
    }
  }, [existing, reset])

  // Kept in the fixed order (Frokost → Snack) whatever order they're tapped in
  const toggleMåltidstype = (type: (typeof MÅLTIDSTYPER)[number]) =>
    setValue(
      'måltidstyper',
      MÅLTIDSTYPER.filter((t) => (t === type ? !valgteMåltidstyper.includes(t) : valgteMåltidstyper.includes(t))),
    )

  const onSubmit = async (data: FormValues) => {
    const payload = {
      tittel: data.tittel,
      beskrivelse: data.beskrivelse || undefined,
      porsjoner: data.porsjoner,
      stykk: data.girStykk ? data.stykk.trim() : null,
      forberedelsestidMinutter: data.forberedelsestidMinutter,
      tilberedningstidMinutter: data.tilberedningstidMinutter,
      ingredienser: data.ingredienser
        .filter((l) => l.tekst.trim())
        .map((l) => tilIngrediensRequest(l.tekst, l.avdeling, butikkvarer)),
      steg: data.steg.map((s) => s.value),
      måltidstyper: data.måltidstyper,
    }

    if (isEdit && id) {
      await updateOppskrift({ id, body: payload }).unwrap()
      navigate(`/oppskrifter/${id}`)
    } else {
      const opprettet = await createOppskrift(payload).unwrap()
      // One at a time, in the chosen order. If one fails, the oppskrift is still saved: the rest can be
      // added from the oppskrift's "⋯" menu
      try {
        for (const [i, fil] of nyeBilder.entries()) {
          setBildeStatus(`Laster opp bilde ${i + 1} av ${nyeBilder.length} …`)
          await lastOppBilde({ oppskriftId: opprettet.id, bilde: await forminsk(fil) }).unwrap()
        }
      } catch {
        alert('Oppskriften er lagret, men ikke alle bildene ble lastet opp. Legg dem til fra «⋯» på oppskriften.')
      }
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
            <Textarea voks className="font-normal" {...register('beskrivelse')} />
          </label>

          {/* What it makes: "4 porsjoner", or e.g. "1 brød" — then a måltid gets the whole oppskrift */}
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-bold" id="gir">Gir *</span>
            <div className="flex gap-2" role="group" aria-labelledby="gir">
              <Input
                type="number"
                min={1}
                inputMode="numeric"
                aria-label="Antall"
                className="w-20 shrink-0 font-normal"
                {...register('porsjoner', { valueAsNumber: true })}
              />
              <Select
                value={girStykk ? 'stykk' : 'porsjoner'}
                onChange={(e) => setValue('girStykk', e.target.value === 'stykk', { shouldValidate: Boolean(errors.stykk) })}
                aria-label="Porsjoner eller noe annet"
                className="w-auto shrink-0"
              >
                <option value="porsjoner">porsjoner</option>
                <option value="stykk">noe annet …</option>
              </Select>
              {girStykk && (
                <Input
                  placeholder="f.eks. brød"
                  aria-label="Hva oppskriften gir"
                  maxLength={30}
                  className="min-w-0 flex-1 font-normal"
                  {...register('stykk')}
                />
              )}
            </div>
            {errors.porsjoner && <span className={errorClass}>{errors.porsjoner.message}</span>}
            {errors.stykk && <span className={errorClass}>{errors.stykk.message}</span>}
            <span className="text-xs text-muted-foreground">
              {girStykk
                ? 'Et måltid i ukesmenyen får hele oppskriften, uansett hvor mange porsjoner måltidet har.'
                : 'Ingrediensene skaleres etter hvor mange porsjoner et måltid har.'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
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

        {/* Bilder: the first one is shown on the card */}
        <section className="flex flex-col gap-2">
          <h2 className={seksjonTittel}>Bilder</h2>
          <p className="text-sm text-muted-foreground">
            Det første bildet vises på oppskriftskortet.{isEdit && ' Endringer i bildene lagres med en gang.'}
          </p>
          {isEdit && existing ? (
            <BilderEditor oppskriftId={existing.id} bilder={existing.bilder} visHjelpetekst={false} />
          ) : (
            <NyeBilder filer={nyeBilder} onChange={setNyeBilder} />
          )}
        </section>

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
              // One row per steg: number, text, and to the right ↑ / ↓ stacked and the bin, centred on the
              // text — like the bin on an ingrediens, so there's no extra row of buttons under each steg
              <div key={field.id} className="flex items-start gap-3">
                <span className="mt-[7px] flex size-[34px] shrink-0 items-center justify-center rounded-full bg-primary font-display font-extrabold text-primary-foreground">
                  {index + 1}
                </span>
                <div className="flex flex-1 flex-col gap-1">
                  <Textarea
                    voks
                    placeholder={`Steg ${index + 1}`}
                    aria-label={`Steg ${index + 1}`}
                    {...register(`steg.${index}.value`)}
                  />
                  {errors.steg?.[index]?.value && <p className={errorClass}>{errors.steg[index].value.message}</p>}
                </div>
                {/* ↑ / ↓ together exactly as tall as a one-line field (48 px), so a short steg is one even row */}
                <div className="-ml-2 flex h-12 shrink-0 items-center">
                  <div className="flex flex-col">
                    <Button variant="ghost" size="icon" onClick={() => moveSteg(index, index - 1)} disabled={index === 0} aria-label={`Flytt steg ${index + 1} opp`} className="h-6 w-9 rounded-lg text-muted-foreground">
                      <ChevronUp size={18} />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => moveSteg(index, index + 1)} disabled={index === stegFields.length - 1} aria-label={`Flytt steg ${index + 1} ned`} className="h-6 w-9 rounded-lg text-muted-foreground">
                      <ChevronDown size={18} />
                    </Button>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => removeSteg(index)} disabled={stegFields.length === 1} aria-label={`Fjern steg ${index + 1}`} className="size-9 text-muted-foreground hover:text-destructive">
                    <Trash2 size={16} />
                  </Button>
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

        <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full md:w-auto md:self-start">
          {bildeStatus ?? (isSubmitting ? 'Lagrer…' : isEdit ? 'Lagre endringer' : 'Opprett oppskrift')}
        </Button>
      </form>
    </div>
  )
}
