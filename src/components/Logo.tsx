import { cx } from './ui'

/** Isotipo de Cevichavo (pez en el bowl con olas y barras). `light` = versión para fondos oscuros. */
export function Mark({ className, light }: { className?: string; light?: boolean }) {
  return <img src={light ? '/logo-mark-light.png' : '/logo-mark.png'} alt="" aria-hidden className={cx('object-contain', className)} draggable={false} />
}

/** Logotipo completo con nombre y lema. `width` en píxeles. */
export default function Logo({ light, width = 200, className }: { light?: boolean; width?: number; className?: string }) {
  return (
    <img
      src={light ? '/logo-cevichavo-light.png' : '/logo-cevichavo.png'}
      alt="Cevichavo"
      draggable={false}
      style={{ width }}
      className={cx('block h-auto max-w-full object-contain', className)}
    />
  )
}
