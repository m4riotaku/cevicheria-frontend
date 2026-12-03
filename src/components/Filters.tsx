import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { cx, Input, Select } from './ui'

/** Minúsculas y sin tildes: "Peña" encuentra "pena" y "PEÑA". */
export function normalize(value: unknown) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

/** Cada palabra buscada debe aparecer en alguno de los campos. */
export function matches(query: string, ...fields: unknown[]) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fields.map(normalize).join(' · ')
  return words.every((w) => hay.includes(w))
}

export function SearchInput({ value, onChange, placeholder, className, label = 'Buscar' }: {
  value: string
  onChange: (v: string) => void
  placeholder: string
  className?: string
  label?: string
}) {
  return (
    <label className={cx('relative block min-w-0 basis-full sm:basis-auto sm:flex-1', className)}>
      <span className="sr-only">{label}</span>
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
      <Input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-9 pr-9"
        autoComplete="off"
        enterKeyHint="search"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="press absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-line/60 hover:text-ink"
          aria-label="Limpiar búsqueda"
        >
          <X className="size-4" />
        </button>
      )}
    </label>
  )
}

/** Fila de filtros: en celular se apila, en escritorio queda en una línea. */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mb-4 flex flex-wrap items-center gap-2', className)}>{children}</div>
}

export function FilterSelect<T extends string>({ value, onChange, options, label, className }: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  label: string
  className?: string
}) {
  return (
    <label className={cx('block min-w-[calc(50%-0.25rem)] flex-1 sm:min-w-0 sm:flex-none', className)}>
      <span className="sr-only">{label}</span>
      <Select value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label} className="sm:w-auto sm:min-w-40">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  )
}

// ------------------------------------------------------------------ fechas

export type DatePreset = 'hoy' | 'ayer' | '7d' | '30d' | 'mes' | 'todo' | 'rango'
export interface DateRange { preset: DatePreset; from: string; to: string }

const PRESET_LABEL: Record<DatePreset, string> = {
  hoy: 'Hoy', ayer: 'Ayer', '7d': 'Últimos 7 días', '30d': 'Últimos 30 días', mes: 'Este mes', todo: 'Todas las fechas', rango: 'Rango…',
}

function isoDay(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Fecha local de un LocalDateTime del backend ("2026-12-02T14:30:00"). */
export function parseLocal(value: string | null | undefined): Date | null {
  if (!value) return null
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function rangeBounds(r: DateRange): [Date | null, Date | null] {
  const today = new Date()
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
  switch (r.preset) {
    case 'hoy': return [start(today), addDays(today, 1)]
    case 'ayer': return [addDays(today, -1), start(today)]
    case '7d': return [addDays(today, -6), addDays(today, 1)]
    case '30d': return [addDays(today, -29), addDays(today, 1)]
    case 'mes': return [new Date(today.getFullYear(), today.getMonth(), 1), addDays(today, 1)]
    case 'rango': {
      const from = parseLocal(r.from)
      const to = parseLocal(r.to)
      return [from, to ? addDays(to, 1) : null]
    }
    default: return [null, null]
  }
}

export function inRange(value: string | null | undefined, r: DateRange) {
  if (r.preset === 'todo') return true
  const d = parseLocal(value)
  if (!d) return false
  const [from, to] = rangeBounds(r)
  return (!from || d >= from) && (!to || d < to)
}

export function rangeLabel(r: DateRange) {
  if (r.preset !== 'rango') return PRESET_LABEL[r.preset]
  const f = (s: string) => (s ? s.split('-').reverse().join('/') : '…')
  return `${f(r.from)} – ${f(r.to)}`
}

export function useDateRange(initial: DatePreset = '30d') {
  const today = isoDay(new Date())
  return useState<DateRange>({ preset: initial, from: today, to: today })
}

export function DateFilter({ value, onChange, presets = ['hoy', 'ayer', '7d', '30d', 'mes', 'todo', 'rango'] }: {
  value: DateRange
  onChange: (r: DateRange) => void
  presets?: DatePreset[]
}) {
  return (
    <div className="flex min-w-[calc(50%-0.25rem)] flex-1 flex-wrap items-center gap-2 sm:min-w-0 sm:flex-none">
      <label className="relative block min-w-0 flex-1 sm:flex-none">
        <span className="sr-only">Periodo</span>
        <CalendarDays aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <Select
          value={value.preset}
          onChange={(e) => onChange({ ...value, preset: e.target.value as DatePreset })}
          aria-label="Periodo"
          className="pl-9 sm:min-w-44"
        >
          {presets.map((p) => (
            <option key={p} value={p}>
              {PRESET_LABEL[p]}
            </option>
          ))}
        </Select>
      </label>
      {value.preset === 'rango' && (
        <div className="flex items-center gap-1.5">
          <Input type="date" aria-label="Desde" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} className="w-auto" />
          <span className="text-ink-3">a</span>
          <Input type="date" aria-label="Hasta" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} className="w-auto" />
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ paginación

export function usePaged<T>(items: T[], size = 50, resetKey?: unknown) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(items.length / size))
  useEffect(() => setPage(0), [resetKey, size])
  useEffect(() => {
    if (page > pages - 1) setPage(pages - 1)
  }, [page, pages])
  const slice = useMemo(() => items.slice(page * size, page * size + size), [items, page, size])
  return { slice, page, pages, setPage, total: items.length, size }
}

export function Pager({ page, pages, setPage, total, size }: { page: number; pages: number; setPage: (p: number) => void; total: number; size: number }) {
  if (total <= size) return null
  const from = page * size + 1
  const to = Math.min(total, from + size - 1)
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-2">
      <span className="num">
        {from}–{to} de {total.toLocaleString('es-PE')}
      </span>
      <div className="flex items-center gap-1">
        <button type="button" className="press grid size-9 place-items-center rounded-md hover:bg-line/60 disabled:opacity-40" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Página anterior">
          <ChevronLeft className="size-4" />
        </button>
        <span className="num min-w-16 text-center">
          {page + 1} / {pages}
        </span>
        <button type="button" className="press grid size-9 place-items-center rounded-md hover:bg-line/60 disabled:opacity-40" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Página siguiente">
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  )
}

/** Texto de resultado: "12 de 340" cuando hay filtros. */
export function ResultCount({ shown, total, noun }: { shown: number; total: number; noun: string }) {
  return (
    <span className="num basis-full text-sm text-ink-3 sm:basis-auto" aria-live="polite">
      {shown === total ? `${total.toLocaleString('es-PE')} ${noun}` : `${shown.toLocaleString('es-PE')} de ${total.toLocaleString('es-PE')} ${noun}`}
    </span>
  )
}

export function formatDateTime(value: string | null | undefined, withTime = true) {
  const d = parseLocal(value)
  if (!d) return '—'
  return d.toLocaleString('es-PE', withTime ? { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', year: 'numeric' })
}
