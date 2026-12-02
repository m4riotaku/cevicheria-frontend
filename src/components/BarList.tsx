import { useState } from 'react'
import { motion } from 'motion/react'
import { cx } from './ui'

export interface BarDatum {
  label: string
  value: number
  hint?: string
}

/** Barras horizontales de una sola serie (magnitud, un solo tono). Etiquetas en tinta de texto. */
export function BarList({ data, format, empty = 'Sin datos todavía', max: maxProp }: { data: BarDatum[]; format: (v: number) => string; empty?: string; max?: number }) {
  const [hover, setHover] = useState<number | null>(null)
  if (!data.length) return <p className="py-6 text-center text-sm text-ink-3">{empty}</p>
  const max = maxProp ?? Math.max(...data.map((d) => d.value), 1)
  return (
    <ul className="space-y-2.5" role="list">
      {data.map((d, i) => (
        <li
          key={d.label}
          className="group relative"
          onMouseEnter={() => setHover(i)}
          onMouseLeave={() => setHover(null)}
          onFocus={() => setHover(i)}
          onBlur={() => setHover(null)}
          tabIndex={0}
          aria-label={`${d.label}: ${format(d.value)}`}
        >
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium text-ink">{d.label}</span>
            <span className="num shrink-0 font-semibold text-ink">{format(d.value)}</span>
          </div>
          <div className="h-2.5 rounded-full bg-line-2">
            <motion.div
              className={cx('h-full origin-left rounded-full', hover === i ? 'bg-cobalt-600' : 'bg-cobalt')}
              style={{ width: `${Math.max((d.value / max) * 100, d.value > 0 ? 2 : 0)}%` }}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.28, delay: Math.min(i, 8) * 0.03, ease: [0.23, 1, 0.32, 1] }}
            />
          </div>
          {hover === i && d.hint && (
            <div className="pointer-events-none absolute -top-9 right-0 z-10 rounded-sm bg-abyss px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-pop">{d.hint}</div>
          )}
        </li>
      ))}
    </ul>
  )
}
