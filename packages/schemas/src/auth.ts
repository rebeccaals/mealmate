import { z } from 'zod'

export const LoginSchema = z.object({
  email: z.string().email('Ugyldig e-postadresse'),
  password: z.string().min(8, 'Passordet må ha minst 8 tegn'),
})

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string().email(),
    displayName: z.string(),
  }),
})

export const ChangePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Skriv inn nåværende passord'),
    newPassword: z.string().min(8, 'Passordet må ha minst 8 tegn'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passordene er ikke like',
  })
  .refine((d) => d.newPassword !== d.currentPassword, {
    path: ['newPassword'],
    message: 'Det nye passordet må være forskjellig fra det gamle',
  })

/** What the API takes — the confirmation field is only checked in the form */
export type ChangePasswordRequest = { currentPassword: string; newPassword: string }
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>
export type LoginInput = z.infer<typeof LoginSchema>
export type AuthResponse = z.infer<typeof AuthResponseSchema>
