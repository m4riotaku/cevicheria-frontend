import { cx } from './ui'

/** Marca Cevichavo: pez-limón sobre olas. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="14" fill="#1a47c8" />
      <path d="M13 37c6-10 16-14 26-12 5 1 9 4 11 7-4-1-8 0-11 2-8 5-18 7-26 3z" fill="#c9f23e" />
      <circle cx="42.5" cy="30.5" r="2.3" fill="#061a45" />
      <path d="M11 46c5 3 10 3 14 0 4 3 9 3 13 0 4 3 9 3 14 0" stroke="#35c8ff" strokeWidth="3.2" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export default function Logo({ light, compact, className }: { light?: boolean; compact?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-2.5', className)}>
      <Mark className={compact ? 'size-8' : 'size-9'} />
      <span className={cx('font-display font-black uppercase leading-none tracking-[0.01em]', compact ? 'text-2xl' : 'text-[28px]', light ? 'text-white' : 'text-abyss')}>
        Cevichavo
      </span>
    </span>
  )
}
