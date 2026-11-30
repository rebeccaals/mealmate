import type { LoginInput, AuthResponse, ChangePasswordRequest } from '@mealmate/schemas'
import { baseApi } from '@/features/api/baseApi'

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<AuthResponse, LoginInput>({
      query: (credentials) => ({
        url: 'auth/login',
        method: 'POST',
        body: credentials,
      }),
    }),
    changePassword: builder.mutation<void, ChangePasswordRequest>({
      query: (body) => ({ url: 'auth/change-password', method: 'POST', body }),
    }),
  }),
})

export const { useLoginMutation, useChangePasswordMutation } = authApi
