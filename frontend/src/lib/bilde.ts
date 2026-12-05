/** Where a bilde is fetched from (no login needed: an <img> can't send the token, the id is random) */
export const bildeUrl = (id: string) => `/api/bilder/${id}`

/** The longest side of a stored bilde: sharp on a phone and a laptop, a few hundred kB as JPEG */
const MAKS_SIDE = 1600

/**
 * Makes a photo smaller before it's uploaded: at most 1600 px on the longest side, as JPEG. Phone
 * photos are often 3–8 MB; this keeps them small enough to store in the database. Turned the right
 * way up (createImageBitmap follows the photo's EXIF rotation).
 */
export async function forminsk(fil: File): Promise<Blob> {
  const bilde = await createImageBitmap(fil, { imageOrientation: 'from-image' })
  const skala = Math.min(1, MAKS_SIDE / Math.max(bilde.width, bilde.height))
  const lerret = document.createElement('canvas')
  lerret.width = Math.round(bilde.width * skala)
  lerret.height = Math.round(bilde.height * skala)
  lerret.getContext('2d')!.drawImage(bilde, 0, 0, lerret.width, lerret.height)
  bilde.close()
  return new Promise((resolve, reject) =>
    lerret.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Kunne ikke lage bildet'))), 'image/jpeg', 0.82),
  )
}
