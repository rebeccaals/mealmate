import type { KategoriListeItem, KategoriRequest } from '@mealmate/schemas'
import { baseApi } from '@/features/api/baseApi'

export const kategorierApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getKategorier: builder.query<KategoriListeItem[], void>({
      query: () => 'kategorier',
      providesTags: ['Kategori'],
    }),
    createKategori: builder.mutation<KategoriListeItem, KategoriRequest>({
      query: (body) => ({ url: 'kategorier', method: 'POST', body }),
      invalidatesTags: ['Kategori'],
    }),
    updateKategori: builder.mutation<KategoriListeItem, { id: string; body: KategoriRequest }>({
      query: ({ id, body }) => ({ url: `kategorier/${id}`, method: 'PUT', body }),
      // Måltider in the ukesmeny show the kategori's name and colour
      invalidatesTags: ['Kategori', 'Ukesmeny'],
    }),
    deleteKategori: builder.mutation<void, string>({
      query: (id) => ({ url: `kategorier/${id}`, method: 'DELETE' }),
      // Måltider that used it lose the label
      invalidatesTags: ['Kategori', 'Ukesmeny'],
    }),
  }),
})

export const {
  useGetKategorierQuery,
  useCreateKategoriMutation,
  useUpdateKategoriMutation,
  useDeleteKategoriMutation,
} = kategorierApi
