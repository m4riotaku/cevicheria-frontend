import { CupSoda, Fish, Flame, IceCreamCone, Salad, Shell, Soup, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { clsx as cx } from 'clsx'

/** Línea ondulada corta, usada bajo los títulos de página. */
export function WaveRule({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 10" className={cx('h-2.5 w-[72px] text-celeste', className)} aria-hidden>
      <path d="M1 5c5.5-5 11.5-5 17 0s11.5 5 17 0 11.5-5 17 0 11.5 5 17 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

/** Olas en capas que se desplazan lentamente (fondos oscuros). */
export function SeaBand({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  const a = tone === 'dark' ? 'text-cobalt/45' : 'text-cobalt/12'
  const b = tone === 'dark' ? 'text-celeste/25' : 'text-celeste/20'
  const path = 'M0 30 C 75 6 150 6 225 30 S 375 54 450 30 S 600 6 675 30 S 825 54 900 30 V 80 H 0 Z'
  return (
    <div className={cx('pointer-events-none overflow-hidden', className)} aria-hidden>
      <div className="wave-drift flex w-[200%]">
        {[0, 1].map((i) => (
          <svg key={i} viewBox="0 0 900 80" preserveAspectRatio="none" className={cx('h-full w-1/2', a)}>
            <path d={path} fill="currentColor" />
          </svg>
        ))}
      </div>
      <div className="wave-drift absolute inset-x-0 bottom-0 flex h-2/3 w-[200%] [animation-duration:15s] [animation-direction:reverse]">
        {[0, 1].map((i) => (
          <svg key={i} viewBox="0 0 900 80" preserveAspectRatio="none" className={cx('h-full w-1/2', b)}>
            <path d={path} fill="currentColor" />
          </svg>
        ))}
      </div>
    </div>
  )
}

/** Silueta de pez (geometría simple). */
export function FishShape({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 24" className={className} aria-hidden>
      <path d="M2 12 L10 5 L10 19 Z" fill="currentColor" />
      <ellipse cx="27" cy="12" rx="18" ry="9" fill="currentColor" />
      <circle cx="37" cy="10" r="1.8" fill="var(--color-abyss)" />
    </svg>
  )
}

/** Bandera del Perú (rojo-blanco-rojo). */
export function PeruFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 12" className={cx('h-3 w-[18px] rounded-[2px]', className)} aria-label="Perú" role="img">
      <rect width="6" height="12" fill="#D91023" />
      <rect x="6" width="6" height="12" fill="#fff" />
      <rect x="12" width="6" height="12" fill="#D91023" />
    </svg>
  )
}

/** Ícono según la categoría del plato. */
export function categoryIcon(name: string | undefined | null): LucideIcon {
  const n = (name ?? '').toLowerCase()
  if (/cevich|tirad|leche|marin|pescad/.test(n)) return Fish
  if (/entrad|causa|concha|choro/.test(n)) return Shell
  if (/calient|jalea|arroz|chicharr|frit|sudad/.test(n)) return Flame
  if (/sopa|chilcano|parihuela|chupe/.test(n)) return Soup
  if (/bebid|chicha|limonad|gaseos|cervez|jugo/.test(n)) return CupSoda
  if (/postre|dulce|helad/.test(n)) return IceCreamCone
  if (/ensalad|guarn/.test(n)) return Salad
  return UtensilsCrossed
}

/** Frase del día para el resumen (rota por fecha). */
const PHRASES = [
  'Que no falte el limón.',
  'Pescado fresco, servicio al toque.',
  'Hoy se vende rico.',
  'El mar manda, la cocina responde.',
  'Leche de tigre bien helada, mesas felices.',
  'Del muelle a la mesa.',
]
export function phraseOfDay() {
  const d = new Date()
  return PHRASES[(d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % PHRASES.length]
}

export function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}
