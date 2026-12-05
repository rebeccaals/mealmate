import type { Oppskrift, OppskriftListItem, OppskriftDetail } from '@mealmate/schemas'
import { baseApi } from '@/features/api/baseApi'

export const oppskrifterApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getOppskrifter: builder.query<OppskriftListItem[], void>({
      query: () => 'oppskrifter',
      providesTags: ['Oppskrift'],
    }),
    getOppskrift: builder.query<OppskriftDetail, string>({
      query: (id) => `oppskrifter/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Oppskrift', id }],
    }),
    // Several at once (the oppskrifter of a måltid), one request each
    getOppskrifterMedIder: builder.query<OppskriftDetail[], string[]>({
      async queryFn(ider, _api, _extra, baseQuery) {
        const svar = await Promise.all(ider.map((id) => baseQuery(`oppskrifter/${id}`)))
        const feil = svar.find((s) => s.error)?.error
        if (feil) return { error: feil }
        return { data: svar.map((s) => s.data as OppskriftDetail) }
      },
      providesTags: (_result, _error, ider) => ider.map((id) => ({ type: 'Oppskrift' as const, id })),
    }),
    // Laget / aldri laget før: one oppskrift by hand, or a måltid's with "Vi har laget dette"
    settLaget: builder.mutation<void, { oppskriftIder: string[]; laget: boolean }>({
      query: (body) => ({ url: 'oppskrifter/laget', method: 'POST', body }),
      invalidatesTags: (_result, _error, { oppskriftIder }) => ['Oppskrift', ...oppskriftIder.map((id) => ({ type: 'Oppskrift' as const, id }))],
    }),
    createOppskrift: builder.mutation<OppskriftDetail, Omit<Oppskrift, 'id'>>({
      query: (body) => ({ url: 'oppskrifter', method: 'POST', body }),
      invalidatesTags: ['Oppskrift', 'Butikkvare', 'Kategori'],
    }),
    updateOppskrift: builder.mutation<OppskriftDetail, { id: string; body: Omit<Oppskrift, 'id'> }>({
      query: ({ id, body }) => ({ url: `oppskrifter/${id}`, method: 'PUT', body }),
      invalidatesTags: (_result, _error, { id }) => ['Oppskrift', { type: 'Oppskrift', id }, 'Butikkvare', 'Handleliste', 'Kategori'],
    }),
    deleteOppskrift: builder.mutation<void, string>({
      query: (id) => ({ url: `oppskrifter/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Oppskrift', 'Butikkvare', 'Handleliste', 'Ukesmeny', 'Kategori'],
    }),
  }),
})

export const {
  useGetOppskrifterQuery,
  useGetOppskriftQuery,
  useGetOppskrifterMedIderQuery,
  useSettLagetMutation,
  useCreateOppskriftMutation,
  useUpdateOppskriftMutation,
  useDeleteOppskriftMutation,
} = oppskrifterApi
