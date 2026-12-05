import type { UkesmenyResponse, MåltidResponse, SaveMåltidRequest, DayOfWeek, Måltidstype } from '@mealmate/schemas'
import { baseApi } from '@/features/api/baseApi'

export const ukesmenyApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUkesmeny: builder.query<UkesmenyResponse, string>({
      query: (ukestart) => `ukesmeny?ukestart=${ukestart}`,
      providesTags: ['Ukesmeny'],
    }),
    // Returns the saved måltid, or nothing (204) if it became empty and was removed
    saveMåltid: builder.mutation<
      MåltidResponse | null,
      { ukestart: string; dag: DayOfWeek; måltidstype: Måltidstype; body: SaveMåltidRequest }
    >({
      query: ({ ukestart, dag, måltidstype, body }) => ({
        url: `ukesmeny/${ukestart}/maltider/${dag}/${måltidstype}`,
        method: 'PUT',
        body,
      }),
      // A måltid in the handleliste updates the list when it changes
      // Kategori: how many måltider use each one may have changed
      invalidatesTags: ['Ukesmeny', 'Handleliste', 'Kategori'],
    }),
    // "Rediger" → "Fjern valgte": several måltider in one week; their varer leave the handleliste too
    fjernMåltider: builder.mutation<void, { ukestart: string; måltidIder: string[] }>({
      query: ({ ukestart, måltidIder }) => ({
        url: `ukesmeny/${ukestart}/maltider/fjern`,
        method: 'POST',
        body: { måltidIder },
      }),
      invalidatesTags: ['Ukesmeny', 'Handleliste', 'Kategori'],
    }),
  }),
})

export const { useGetUkesmenyQuery, useSaveMåltidMutation, useFjernMåltiderMutation } = ukesmenyApi
