import type { BrukLagervarerRequest, EndreLagervareRequest, Lagervare, LagervareFraHandlelisten, LeggInnLagervareRequest } from '@mealmate/schemas'
import { baseApi } from '@/features/api/baseApi'

// Like the handleliste: every change returns the whole matlager, written straight into the cache
const oppdaterCache = {
  async onQueryStarted(_arg: unknown, { dispatch, queryFulfilled }: { dispatch: (a: unknown) => unknown; queryFulfilled: Promise<{ data: Lagervare[] }> }) {
    try {
      const { data } = await queryFulfilled
      dispatch(matlagerApi.util.upsertQueryData('getLagervarer', undefined, data))
    } catch {
      // The error is shown by the component that triggered the mutation
    }
  },
}

export const matlagerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getLagervarer: builder.query<Lagervare[], void>({
      query: () => 'lagervarer',
      providesTags: ['Lagervare'],
    }),
    leggInnLagervare: builder.mutation<Lagervare[], LeggInnLagervareRequest>({
      query: (body) => ({ url: 'lagervarer', method: 'POST', body }),
      // May have created a new butikkvare
      invalidatesTags: ['Butikkvare'],
      ...oppdaterCache,
    }),
    // "Legg i matlageret?" after "Fjern handlede"
    leggInnFraHandlelisten: builder.mutation<Lagervare[], LagervareFraHandlelisten[]>({
      query: (lagervarer) => ({ url: 'lagervarer/fra-handlelisten', method: 'POST', body: { lagervarer } }),
      ...oppdaterCache,
    }),
    endreLagervare: builder.mutation<Lagervare[], { id: string } & EndreLagervareRequest>({
      query: ({ id, ...body }) => ({ url: `lagervarer/${id}`, method: 'PUT', body }),
      ...oppdaterCache,
    }),
    // "Vi har laget dette"
    brukLagervarer: builder.mutation<Lagervare[], BrukLagervarerRequest>({
      query: (body) => ({ url: 'lagervarer/brukt', method: 'POST', body }),
      ...oppdaterCache,
    }),
    fjernLagervare: builder.mutation<Lagervare[], string>({
      query: (id) => ({ url: `lagervarer/${id}`, method: 'DELETE' }),
      ...oppdaterCache,
    }),
  }),
})

export const {
  useGetLagervarerQuery,
  useLeggInnLagervareMutation,
  useLeggInnFraHandlelistenMutation,
  useEndreLagervareMutation,
  useFjernLagervareMutation,
  useBrukLagervarerMutation,
} = matlagerApi
