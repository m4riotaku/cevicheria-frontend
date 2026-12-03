import { cx } from './ui'

/** Isotipo de Cevichavo (pez en el bowl con olas y barras). `light` = versión para fondos oscuros. */
export function Mark({ className, light }: { className?: string; light?: boolean }) {
  return <img src={light ? '/logo-mark-light.png' : '/logo-mark.png'} alt="" aria-hidden className={cx('object-contain', className)} draggable={false} />
}

/**
 * Logotipo completo con nombre y lema. `width` en píxeles.
 * El lema se escribe como texto (la imagen original decía "Gestión de gestión"), así se lee nítido y se puede traducir.
 */
export default function Logo({ light, width = 200, className }: { light?: boolean; width?: number; className?: string }) {
  return (
    <span className={cx('relative block max-w-full', className)} style={{ width }} role="img" aria-label="Cevichavo, sistema de gestión para cevicherías">
      <img
        src={light ? '/logo-cevichavo-nombre-light.png' : '/logo-cevichavo-nombre.png'}
        alt=""
        draggable={false}
        className="block h-auto w-full object-contain"
      />
      {/* En tamaños pequeños el lema no se lee: se muestra solo el nombre. */}
      {width >= 240 && (
        <span
          aria-hidden
          className={cx('absolute whitespace-nowrap font-semibold uppercase leading-none', light ? 'text-white' : 'text-abyss')}
          style={{ left: '29.3%', top: '75%', fontSize: width * 0.0258, letterSpacing: '0.2em' }}
        >
          Sistema de gestión para cevicherías
        </span>
      )}
    </span>
  )
}
