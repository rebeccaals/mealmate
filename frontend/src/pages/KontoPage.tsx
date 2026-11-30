import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, LogOut } from 'lucide-react'
import { ChangePasswordSchema, type ChangePasswordInput } from '@mealmate/schemas'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { logout } from '@/features/auth/authSlice'
import { useChangePasswordMutation } from '@/features/auth/authApi'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'

// The API sends a plain-text reason with 400 Bad Request (e.g. "Nåværende passord er feil.")
function feilmelding(error: unknown): string {
  const data = (error as { data?: unknown })?.data
  return typeof data === 'string' ? data : 'Klarte ikke å endre passordet. Prøv igjen.'
}

const labelClass = 'flex flex-col gap-1.5 text-sm font-bold'

export default function KontoPage() {
  const dispatch = useAppDispatch()
  const user = useAppSelector((state) => state.auth.user)
  const [changePassword, { isSuccess: endret, reset: nullstillStatus }] = useChangePasswordMutation()

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({
    resolver: zodResolver(ChangePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  })

  const onSubmit = async ({ currentPassword, newPassword }: ChangePasswordInput) => {
    try {
      await changePassword({ currentPassword, newPassword }).unwrap()
      reset()
    } catch (e) {
      setError('root', { message: feilmelding(e) })
    }
  }

  return (
    <div className="mx-auto md:max-w-xl">
      <PageHeader title="Konto">
        {user && (
          <div className="flex flex-col">
            <span className="font-bold">{user.displayName}</span>
            <span className="text-sm text-muted-foreground">{user.email}</span>
          </div>
        )}
      </PageHeader>

      <section className="flex flex-col gap-3">
        <h2 className="text-[1.375rem] font-extrabold">Endre passord</h2>
        <Card className="p-5">
          <form onSubmit={handleSubmit(onSubmit)} onChange={() => endret && nullstillStatus()} className="flex flex-col gap-4">
            <label className={labelClass}>
              Nåværende passord
              <Input type="password" autoComplete="current-password" className="font-normal" {...register('currentPassword')} />
              {errors.currentPassword && <span className="text-sm font-normal text-destructive">{errors.currentPassword.message}</span>}
            </label>
            <label className={labelClass}>
              Nytt passord
              <Input type="password" autoComplete="new-password" className="font-normal" {...register('newPassword')} />
              {errors.newPassword ? (
                <span className="text-sm font-normal text-destructive">{errors.newPassword.message}</span>
              ) : (
                <span className="text-sm font-normal text-muted-foreground">Minst 8 tegn.</span>
              )}
            </label>
            <label className={labelClass}>
              Gjenta nytt passord
              <Input type="password" autoComplete="new-password" className="font-normal" {...register('confirmPassword')} />
              {errors.confirmPassword && <span className="text-sm font-normal text-destructive">{errors.confirmPassword.message}</span>}
            </label>

            {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}
            {endret && (
              <p className="flex items-center gap-1.5 text-sm font-bold text-primary" role="status">
                <Check size={16} aria-hidden /> Passordet er endret
              </p>
            )}

            <Button type="submit" variant="primary" size="lg" disabled={isSubmitting} className="w-full md:w-auto md:self-start">
              {isSubmitting ? 'Lagrer…' : 'Endre passord'}
            </Button>
          </form>
        </Card>
      </section>

      <Button variant="ghost" onClick={() => dispatch(logout())} className="mt-6 px-3 text-muted-foreground">
        <LogOut size={18} aria-hidden />
        Logg ut
      </Button>
    </div>
  )
}
