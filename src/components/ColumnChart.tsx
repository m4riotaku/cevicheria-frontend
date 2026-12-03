import { useState } from 'react'
import { cx } from './ui'

export interface ColumnDatum {
  key: string
  label: string
  /** Etiqueta larga para el detalle (por ejemplo "sáb 28/11"). */
  title: string
  value: number
  hint?: string
  muted?: boolean
}

/**
 * Columnas de una sola serie (magnitud en un solo tono). Eje y rejilla discretos, valor máximo rotulado
 * y detalle al pasar el cursor o al enfocar con teclado. Se usa para ventas por día y por hora.
 */
export function ColumnChart({ data, format, height = 180, empty = 'Sin datos en este periodo', labelEvery }: {
  data: ColumnDatum[]
  format: (v: number) => string
  height?: number
  empty?: string
  labelEvery?: number
}) {
  const [active, setActive] = useState<number | null>(null)
  if (!data.length || data.every((d) => d.value === 0)) return <p className="py-10 text-center text-sm text-ink-3">{empty}</p>
  const max = Math.max(...data.map((d) => d.value), 1)
  const peak = data.findIndex((d) => d.value === max)
  const every = labelEvery ?? (data.length > 20 ? Math.ceil(data.length / 10) : 1)
  const focus = active ?? peak
  const f = data[focus]

  return (
    <div>
      <div className="mb-3 flex min-h-11 items-end justify-between gap-3" aria-live="polite">
        <div>
          <p className="text-sm text-ink-2">{active == null ? 'Mejor momento' : f.title}</p>
          <p className="num font-display text-2xl font-black leading-tight">{format(f.value)}</p>
        </div>
        {f.hint && <p className="num text-right text-sm text-ink-3">{active == null ? `${f.title} · ` : ''}{f.hint}</p>}
      </div>
      <div className="relative" style={{ height }}>
        {[0.5, 1].map((g) => (
          <div key={g} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line-2" style={{ bottom: `${g * 100}%` }} aria-hidden />
        ))}
        <ul className="absolute inset-0 flex items-end gap-[2px]" role="list" onMouseLeave={() => setActive(null)}>
          {data.map((d, i) => (
            <li
              key={d.key}
              className="group relative flex h-full min-w-0 flex-1 items-end"
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              tabIndex={0}
              aria-label={`${d.title}: ${format(d.value)}${d.hint ? `, ${d.hint}` : ''}`}
            >
              <div
                className={cx(
                  'w-full rounded-t-[4px] transition-colors duration-150',
                  d.muted ? 'bg-cobalt/35' : i === focus ? 'bg-cobalt-600' : 'bg-cobalt',
                )}
                style={{ height: `${Math.max((d.value / max) * 100, d.value > 0 ? 1.5 : 0)}%` }}
              />
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-1.5 flex gap-[2px]" aria-hidden>
        {data.map((d, i) => (
          <span key={d.key} className="num min-w-0 flex-1 truncate text-center text-[11px] text-ink-3">
            {i % every === 0 ? d.label : ''}
          </span>
        ))}
      </div>
    </div>
  )
}
