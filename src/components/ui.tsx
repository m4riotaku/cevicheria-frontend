import { clsx } from 'clsx'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { X, Loader2, Fish } from 'lucide-react'
import { WaveRule } from './Sea'
import {
  Children, cloneElement, forwardRef, isValidElement, useEffect, useId, type ReactElement, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react'
import { createPortal } from 'react-dom'

export const cx = clsx

/* ---------- Botones ---------- */
type BtnVariant = 'primary' | 'signal' | 'secondary' | 'ghost' | 'danger' | 'dark'
type BtnSize = 'sm' | 'md' | 'lg'
const btnVariant: Record<BtnVariant, string> = {
  primary: 'bg-cobalt text-white hover:bg-cobalt-600 shadow-[0_1px_0_rgb(255_255_255/0.15)_inset]',
  signal: 'bg-celeste text-abyss hover:bg-[#7ad3ff]',
  secondary: 'bg-surface text-ink border border-line hover:border-cobalt/40 hover:bg-cobalt-50',
  ghost: 'text-ink-2 hover:bg-cobalt-50 hover:text-ink',
  danger: 'bg-surface text-chicha-ink border border-chicha/40 hover:bg-chicha-bg',
  dark: 'bg-abyss text-white hover:bg-abyss-2',
}
const btnSize: Record<BtnSize, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-sm',
  md: 'h-11 px-4 text-[15px] gap-2 rounded-md',
  lg: 'h-13 px-5 text-base gap-2.5 rounded-md',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant
  size?: BtnSize
  loading?: boolean
  icon?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cx(
        'press inline-flex select-none items-center justify-center font-semibold whitespace-nowrap',
        'disabled:cursor-not-allowed disabled:opacity-50',
        btnVariant[variant],
        btnSize[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
})

export function IconButton({ label, className, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cx('press inline-grid size-10 place-items-center rounded-md text-ink-2 hover:bg-cobalt-50 hover:text-ink', className)}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ---------- Campos ---------- */
const fieldBase =
  'w-full rounded-md border border-line bg-surface px-3 text-[15px] text-ink placeholder:text-ink-3 transition-[border-color,box-shadow] duration-150 hover:border-[#b9c6e2] focus:border-cobalt focus:outline-none focus:ring-3 focus:ring-cobalt/15 disabled:bg-line-2 disabled:text-ink-3'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(fieldBase, 'h-11', className)} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cx(fieldBase, 'h-11 appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%2366759a%22%20stroke-width%3D%222.5%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22/%3E%3C/svg%3E")] bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-9', className)} {...rest}>
      {children}
    </select>
  )
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cx(fieldBase, 'min-h-20 py-2.5', className)} {...rest} />
})

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: (id: string) => ReactNode; className?: string }) {
  const id = useId()
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink-2">
        {label}
      </label>
      {children(id)}
      {error ? <p className="text-sm text-chicha-ink">{error}</p> : hint ? <p className="text-sm text-ink-3">{hint}</p> : null}
    </div>
  )
}

/* ---------- Insignias ---------- */
export type Tone = 'neutral' | 'cobalt' | 'limon' | 'aji' | 'chicha' | 'cian'
const toneCls: Record<Tone, string> = {
  neutral: 'bg-line-2 text-ink-2',
  cobalt: 'bg-cobalt-50 text-cobalt',
  limon: 'bg-limon-bg text-limon-ink',
  aji: 'bg-aji-bg text-aji-ink',
  chicha: 'bg-chicha-bg text-chicha-ink',
  cian: 'bg-cian-bg text-cian-ink',
}
export function Badge({ tone = 'neutral', children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cx('inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold whitespace-nowrap', toneCls[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  )
}

export const orderTone: Record<string, Tone> = {
  SOLICITADO: 'aji', ABIERTO: 'aji', CONFIRMADO: 'cian', PREPARANDO: 'cian', LISTO: 'limon', ENTREGADO: 'cobalt',
  CERRADO: 'neutral', RECHAZADO: 'chicha', ANULADO: 'chicha', FUSIONADO: 'neutral',
}
export const itemTone: Record<string, Tone> = {
  PENDIENTE: 'aji', CONFIRMADO: 'cian', PREPARANDO: 'cian', LISTO: 'limon', ENTREGADO: 'cobalt', ANULADO: 'chicha',
}

/* ---------- Firma: número de pedido en banda chicha ---------- */
export function OrderTag({ number, tone = 'limon', size = 'md', className }: { number: string | number; tone?: 'limon' | 'aji' | 'chicha' | 'cian' | 'cobalt'; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const bg = { limon: 'bg-limon text-abyss', aji: 'bg-aji text-abyss', chicha: 'bg-chicha text-white', cian: 'bg-cian text-abyss', cobalt: 'bg-cobalt text-white' }[tone]
  const sz = { sm: 'text-base px-1.5 py-0.5', md: 'text-xl px-2 py-1', lg: 'text-4xl px-2.5 py-1', xl: 'text-6xl px-3 py-1.5' }[size]
  return (
    <span className={cx('chicha-band num inline-block rounded-[4px]', bg, sz, className)}>
      <span className="opacity-60">#</span>
      {String(number).replace(/^#/, '')}
    </span>
  )
}

/* ---------- Estructura ---------- */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-4xl font-extrabold leading-none tracking-[-0.01em] text-ink uppercase">{title}</h1>
        <WaveRule className="mt-2" />
        {description && <p className="mt-2 max-w-[65ch] text-[15px] text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Panel({ title, actions, children, className, bodyClass }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={cx('min-w-0 rounded-lg border border-line bg-surface', className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-line-2 px-5 py-3.5">
          {typeof title === 'string' ? <h2 className="text-[15px] font-bold text-ink">{title}</h2> : title}
          {actions}
        </header>
      )}
      <div className={cx('p-5', bodyClass)}>{children}</div>
    </section>
  )
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 grid size-12 place-items-center rounded-full bg-cobalt-50 text-cobalt">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 max-w-[46ch] text-sm text-ink-2">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ label = 'Cargando' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-10 text-sm text-ink-3" role="status">
      <Fish className="fish-bob size-5 text-cobalt" aria-hidden /> {label}…
    </div>
  )
}

export function ErrorNote({ error, children }: { error?: unknown; children?: ReactNode }) {
  const msg = children ?? (error instanceof Error ? error.message : 'No se pudo cargar.')
  return <div className="rounded-md border border-chicha/30 bg-chicha-bg px-4 py-3 text-sm text-chicha-ink">{msg}</div>
}

/* ---------- Segmentado ---------- */
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div role="radiogroup" className={cx('inline-flex max-w-full overflow-x-auto rounded-md border border-line bg-surface p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'press h-9 shrink-0 rounded-sm px-3 text-sm font-semibold whitespace-nowrap',
            value === o.value ? 'bg-abyss text-white' : 'text-ink-2 hover:bg-cobalt-50 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Hoja lateral y diálogo ---------- */
function useEsc(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
}

export function Sheet({ open, onClose, title, children, footer, width = 'max-w-lg' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEsc(open, onClose)
  const reduce = useReducedMotion()
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50">
          <motion.div className="absolute inset-0 bg-abyss/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            className={cx('absolute inset-y-0 right-0 flex w-full flex-col bg-surface shadow-pop', width)}
            initial={reduce ? { opacity: 0 } : { x: '100%' }}
            animate={reduce ? { opacity: 1 } : { x: 0 }}
            exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
          >
            <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div className="min-w-0 text-lg font-bold">{title}</div>
              <IconButton label="Cerrar" onClick={onClose}>
                <X className="size-5" />
              </IconButton>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
            {footer && <footer className="border-t border-line px-5 py-4">{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function Dialog({ open, onClose, title, children, footer, width = 'max-w-md' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEsc(open, onClose)
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-abyss/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            className={cx('relative flex max-h-[calc(100dvh-2rem)] w-full flex-col rounded-lg bg-surface shadow-pop', width)}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          >
            <header className="flex items-center justify-between gap-3 px-5 pt-5">
              <h2 className="text-lg font-bold">{title}</h2>
              <IconButton label="Cerrar" onClick={onClose}>
                <X className="size-5" />
              </IconButton>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer && <footer className="flex flex-wrap justify-end gap-2 border-t border-line-2 px-5 py-4">{footer}</footer>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ---------- Tabla (mobile first: en celular cada fila es una tarjeta) ---------- */
function labelCells(children: ReactNode, head: ReactNode[]) {
  return Children.map(children, (row) => {
    if (!isValidElement<{ children?: ReactNode }>(row)) return row
    let i = 0
    const cells = Children.map(row.props.children, (cell) => {
      if (!isValidElement(cell)) return cell
      const h = head[i++]
      return cloneElement(cell as ReactElement<Record<string, unknown>>, { 'data-label': typeof h === 'string' ? h : '' })
    })
    return cloneElement(row, {}, cells)
  })
}

export function Table({ head, children, className, compact }: { head: ReactNode[]; children: ReactNode; className?: string; compact?: boolean }) {
  return (
    <div className={cx('md:overflow-x-auto', className)}>
      <table className={cx('rtable w-full border-collapse text-left text-[14px]', !compact && 'md:min-w-[560px]')}>
        <thead>
          <tr className="border-b border-line text-xs font-bold tracking-wide text-ink-3 uppercase">
            {head.map((h, i) => (
              <th key={i} className="px-3 py-2.5 first:pl-5 last:pr-5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="md:[&>tr]:border-b md:[&>tr]:border-line-2 md:[&>tr:last-child]:border-0 md:[&_td]:px-3 md:[&_td]:py-3 md:[&_td:first-child]:pl-5 md:[&_td:last-child]:pr-5">
          {labelCells(children, head)}
        </tbody>
      </table>
    </div>
  )
}
