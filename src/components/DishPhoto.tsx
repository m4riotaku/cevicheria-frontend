import { useEffect, useState, type ReactNode } from 'react'
import { ImagePlus } from 'lucide-react'
import { api, apiUrl } from '../lib/api'
import { Button, Input, Segmented } from './ui'

/** Foto elegida en el formulario: un archivo pendiente de subir o una dirección. */
export interface PhotoDraft { url: string; file: Blob | null }

const UPLOADED = '/menu/photos/'
const src = (url: string) => (url.startsWith(UPLOADED) ? apiUrl(url) : url)
export const photoOk = (p: PhotoDraft) => !!p.file || !p.url.trim() || p.url.startsWith(UPLOADED) || /^https:\/\/\S+\.\S+/i.test(p.url.trim())

/** Si la foto no existe o no carga, se muestra el contenido alternativo en lugar de un recuadro roto. */
export function DishPhoto({ url, className, fallback = null }: { url?: string | null; className?: string; fallback?: ReactNode }) {
  const [failed, setFailed] = useState<string | null>(null)
  if (!url || failed === url) return <>{fallback}</>
  return <img src={src(url)} alt="" loading="lazy" className={className} onError={() => setFailed(url)} />
}

/** Sube la foto si hace falta y devuelve la dirección que se guarda en el plato. */
export async function savePhoto(b: number, br: number, p: PhotoDraft) {
  if (!p.file) return p.url.trim()
  return (await api.upload<{ url: string }>('/menu/photos', p.file, { businessId: b, branchId: br })).url
}

/** Las fotos de celular pesan varios MB: se reducen aquí para que la carta cargue rápido. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('No se pudo leer esa imagen. Usa una foto JPG, PNG o WebP.')
  })
  const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82))
  if (!blob) throw new Error('No se pudo preparar la foto. Prueba con otra.')
  return blob
}

export function PhotoField({ value, onChange, className }: { value: PhotoDraft; onChange: (p: PhotoDraft) => void; className?: string }) {
  const [mode, setMode] = useState<'file' | 'url'>(value.url && !value.url.startsWith(UPLOADED) ? 'url' : 'file')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState('')
  useEffect(() => {
    if (!value.file) return setPreview('')
    const local = URL.createObjectURL(value.file)
    setPreview(local)
    return () => URL.revokeObjectURL(local)
  }, [value.file])

  const external = value.url.startsWith(UPLOADED) ? '' : value.url
  const shown = value.file ? preview : photoOk(value) ? value.url.trim() : ''
  const empty = (
    <span className="grid size-24 shrink-0 place-items-center rounded-md border border-dashed border-line text-ink-3">
      <ImagePlus className="size-6" aria-hidden />
    </span>
  )

  async function pick(file?: File) {
    if (!file) return
    setError('')
    try {
      onChange({ url: '', file: await shrink(file) })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className={className}>
      <p className="mb-1.5 text-sm font-semibold text-ink-2">Foto (opcional)</p>
      <div className="flex gap-4">
        <DishPhoto url={shown} className="size-24 shrink-0 rounded-md object-cover" fallback={empty} />
        <div className="min-w-0 flex-1 space-y-2">
          <Segmented value={mode} onChange={setMode} options={[{ value: 'file', label: 'Subir foto' }, { value: 'url', label: 'Usar enlace' }]} />
          {mode === 'file' ? (
            <label className="press inline-flex h-9 cursor-pointer items-center rounded-sm bg-cobalt-50 px-3 text-sm font-semibold text-cobalt focus-within:ring-3 focus-within:ring-cobalt/25">
              {value.file || value.url.startsWith(UPLOADED) ? 'Cambiar foto' : 'Elegir foto'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  void pick(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          ) : (
            <Input aria-label="Enlace de la foto" inputMode="url" maxLength={1000} value={external} placeholder="https://…" onChange={(e) => onChange({ url: e.target.value, file: null })} />
          )}
          {error || !photoOk(value) ? <p className="text-sm text-chicha-ink">{error || 'El enlace debe empezar con https://'}</p> : null}
          {(value.file || value.url) && (
            <Button size="sm" variant="ghost" className="ml-1" onClick={() => { setError(''); onChange({ url: '', file: null }) }}>Quitar foto</Button>
          )}
        </div>
      </div>
    </div>
  )
}
