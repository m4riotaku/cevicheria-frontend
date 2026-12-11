const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api'
const TOKEN_KEY = 'cevichavo.token'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

let token: string | null = readToken()
let onUnauthorized: (() => void) | null = null

function readToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(value: string | null) {
  token = value
  try {
    if (value) sessionStorage.setItem(TOKEN_KEY, value)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* almacenamiento no disponible */
  }
}

export function getToken() {
  return token
}

export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

type Query = Record<string, string | number | boolean | null | undefined>

function buildUrl(path: string, query?: Query) {
  const url = `${BASE}${path.startsWith('/') ? path : `/${path}`}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') params.set(k, String(v))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

const FALLBACK: Record<number, string> = {
  400: 'Los datos enviados no son válidos.',
  401: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  403: 'No tienes permiso para esta operación.',
  404: 'No se encontró el registro.',
  409: 'La operación entra en conflicto con otros registros.',
  500: 'El servidor tuvo un problema. Intenta de nuevo.',
}

async function request<T>(method: string, path: string, opts: { query?: Query; body?: unknown; file?: Blob } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers: {
        Accept: 'application/json',
        ...(opts.file ? { 'Content-Type': opts.file.type || 'application/octet-stream' } : {}),
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.file ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    })
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor. Revisa tu internet o la URL de la API.')
  }

  if (res.status === 401 && path !== '/token') onUnauthorized?.()

  if (!res.ok) {
    let message = FALLBACK[res.status] ?? `Error ${res.status}`
    try {
      const data = await res.json()
      if (data && typeof data.message === 'string' && data.message.trim()) message = data.message
    } catch {
      /* sin cuerpo */
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

export const api = {
  get: <T>(path: string, query?: Query) => request<T>('GET', path, { query }),
  post: <T>(path: string, body?: unknown, query?: Query) => request<T>('POST', path, { body: body ?? {}, query }),
  put: <T>(path: string, body?: unknown, query?: Query) => request<T>('PUT', path, { body, query }),
  del: <T = void>(path: string, query?: Query, body?: unknown) => request<T>('DELETE', path, { query, body }),
  upload: <T>(path: string, file: Blob, query?: Query) => request<T>('POST', path, { file, query }),
}

/** Dirección completa de un recurso de la API, por ejemplo una foto. */
export const apiUrl = (path: string) => buildUrl(path)

export function errorMessage(e: unknown) {
  if (e instanceof ApiError) return e.message
  if (e instanceof Error) return e.message
  return 'Ocurrió un error inesperado.'
}

/** Clave única para operaciones idempotentes (pagos, movimientos, pedidos). */
export function opKey(prefix: string) {
  const rnd = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${rnd}`
}
