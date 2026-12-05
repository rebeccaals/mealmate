import type { Avdeling, Handleliste, LeggTilVareRequest, Mengde } from '@mealmate/schemas'
import { baseApi } from '@/features/api/baseApi'

// Every mutation returns the whole handleliste, which is written straight into the cache
// (no extra GET). The ukesmeny is refetched when måltider are added/removed, since their
// "in the handleliste" mark changes.
const oppdaterCache = {
  async onQueryStarted(_arg: unknown, { dispatch, queryFulfilled }: { dispatch: (a: unknown) => unknown; queryFulfilled: Promise<{ data: Handleliste }> }) {
    try {
      const { data } = await queryFulfilled
      dispatch(handlelisteApi.util.upsertQueryData('getHandleliste', undefined, data))
    } catch {
      // The error is shown by the component that triggered the mutation
    }
  },
}

export const handlelisteApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getHandleliste: builder.query<Handleliste, void>({
      query: () => 'handleliste',
      providesTags: ['Handleliste'],
    }),
    leggTilMåltider: builder.mutation<Handleliste, string[]>({
      query: (måltidIder) => ({ url: 'handleliste/maltider', method: 'POST', body: { måltidIder } }),
      invalidatesTags: ['Ukesmeny'],
      ...oppdaterCache,
    }),
    // Puts måltider back even if they're marked as added (after the varer were deleted by hand)
    leggTilMåltiderPåNytt: builder.mutation<Handleliste, string[]>({
      query: (måltidIder) => ({ url: 'handleliste/maltider/pa-nytt', method: 'POST', body: { måltidIder } }),
      invalidatesTags: ['Ukesmeny'],
      ...oppdaterCache,
    }),
    fjernMåltid: builder.mutation<Handleliste, string>({
      query: (måltidId) => ({ url: `handleliste/maltider/${måltidId}`, method: 'DELETE' }),
      invalidatesTags: ['Ukesmeny'],
      ...oppdaterCache,
    }),
    leggTilOppskrift: builder.mutation<Handleliste, { oppskriftId: string; porsjoner: number }>({
      query: (body) => ({ url: 'handleliste/oppskrift', method: 'POST', body }),
      ...oppdaterCache,
    }),
    leggTilVare: builder.mutation<Handleliste, LeggTilVareRequest>({
      query: (body) => ({ url: 'handleliste/varer', method: 'POST', body }),
      // May have created a new butikkvare
      invalidatesTags: ['Butikkvare'],
      ...oppdaterCache,
    }),
    kryssAv: builder.mutation<Handleliste, { id: string; avkrysset: boolean; kjøptMengde: string | null }>({
      query: ({ id, ...body }) => ({ url: `handleliste/varer/${id}`, method: 'PATCH', body }),
      // Tick immediately; the server's answer replaces it, and a failure rolls it back
      // kjøptMengde must be set too: without it the row briefly thinks the need has changed since it
      // was bought and shows the "Trenger nå …" warning, so it jumps in height until the server answers
      async onQueryStarted({ id, avkrysset, kjøptMengde }, { dispatch, queryFulfilled }) {
        const patch = dispatch(handlelisteApi.util.updateQueryData('getHandleliste', undefined, (liste) => {
          const vare = liste.varer.find((v) => v.id === id)
          if (vare) {
            vare.avkrysset = avkrysset
            vare.kjøptMengde = kjøptMengde
            // Bought after all: no longer ikke funnet
            if (avkrysset) vare.ikkeFunnet = false
          }
        }))
        try {
          const { data } = await queryFulfilled
          dispatch(handlelisteApi.util.upsertQueryData('getHandleliste', undefined, data))
        } catch {
          patch.undo()
        }
      },
    }),
    fjernVare: builder.mutation<Handleliste, string>({
      query: (id) => ({ url: `handleliste/varer/${id}`, method: 'DELETE' }),
      ...oppdaterCache,
    }),
    // Ikke funnet: the other way to tick a vare (it unticks it). Optimistic, like ticking
    setIkkeFunnet: builder.mutation<Handleliste, { id: string; ikkeFunnet: boolean }>({
      query: ({ id, ikkeFunnet }) => ({ url: `handleliste/varer/${id}/ikke-funnet`, method: 'PUT', body: { ikkeFunnet } }),
      async onQueryStarted({ id, ikkeFunnet }, { dispatch, queryFulfilled }) {
        const patch = dispatch(handlelisteApi.util.updateQueryData('getHandleliste', undefined, (liste) => {
          const vare = liste.varer.find((v) => v.id === id)
          if (!vare) return
          vare.ikkeFunnet = ikkeFunnet
          if (ikkeFunnet) {
            vare.avkrysset = false
            vare.kjøptMengde = null
            vare.avkryssetAv = null
          }
        }))
        try {
          const { data } = await queryFulfilled
          dispatch(handlelisteApi.util.upsertQueryData('getHandleliste', undefined, data))
        } catch {
          patch.undo()
        }
      },
    }),
    // Har hjemme: replaces what the household has of the vare (empty = "Trenger likevel").
    // Optimistic, so tapping − / + feels instant
    setHarHjemme: builder.mutation<Handleliste, { id: string; mengder: Mengde[] }>({
      query: ({ id, mengder }) => ({ url: `handleliste/varer/${id}/har-hjemme`, method: 'PUT', body: { mengder } }),
      async onQueryStarted({ id, mengder }, { dispatch, queryFulfilled }) {
        const patch = dispatch(handlelisteApi.util.updateQueryData('getHandleliste', undefined, (liste) => {
          const vare = liste.varer.find((v) => v.id === id)
          if (vare) vare.harHjemme = mengder
        }))
        try {
          const { data } = await queryFulfilled
          dispatch(handlelisteApi.util.upsertQueryData('getHandleliste', undefined, data))
        } catch {
          patch.undo()
        }
      },
    }),
    // "Fjern handlede": the avkryssede varer and the ones in "Har hjemme" (worked out here, since
    // the unit conversion lives in @mealmate/schemas)
    fjernAvkryssede: builder.mutation<Handleliste, string[]>({
      query: (hjemmeIder) => ({ url: 'handleliste/fjern-avkryssede', method: 'POST', body: { hjemmeIder } }),
      ...oppdaterCache,
    }),
    setAvdelingsrekkefølge: builder.mutation<Handleliste, Avdeling[]>({
      query: (body) => ({ url: 'handleliste/avdelingsrekkefolge', method: 'PUT', body }),
      // Optimistic: the new order shows at once (a dragged avdeling stays where it was dropped),
      // and is put back if saving fails
      async onQueryStarted(rekkefølge, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          handlelisteApi.util.updateQueryData('getHandleliste', undefined, (utkast) => {
            utkast.avdelingsrekkefølge = rekkefølge
          }),
        )
        try {
          const { data } = await queryFulfilled
          dispatch(handlelisteApi.util.upsertQueryData('getHandleliste', undefined, data))
        } catch {
          patch.undo()
        }
      },
    }),
  }),
})

export const {
  useGetHandlelisteQuery,
  useLeggTilMåltiderMutation,
  useLeggTilMåltiderPåNyttMutation,
  useFjernMåltidMutation,
  useLeggTilOppskriftMutation,
  useLeggTilVareMutation,
  useKryssAvMutation,
  useFjernVareMutation,
  useFjernAvkryssedeMutation,
  useSetHarHjemmeMutation,
  useSetIkkeFunnetMutation,
  useSetAvdelingsrekkefølgeMutation,
} = handlelisteApi
