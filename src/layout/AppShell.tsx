import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Bell, ChevronsUpDown, LogOut, Menu, X } from 'lucide-react'
import { useSession, roleLabel } from '../lib/session'
import { useOrders } from '../lib/queries'
import { NAV, visible } from './nav'
import { cx, IconButton, OrderTag, Spinner } from '../components/ui'
import { initials, orderStatusLabel } from '../lib/format'
import Logo from '../components/Logo'
import { PeruFlag, SeaBand } from '../components/Sea'

export default function AppShell() {
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* Riel cobalto (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh lg:block">
        <Rail />
      </aside>

      {/* Riel móvil */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div className="absolute inset-0 bg-abyss/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              className="absolute inset-y-0 left-0 w-[272px]"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
            >
              <Rail onClose={() => setOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex min-w-0 flex-col">
        <TopBar onMenu={() => setOpen(true)} />
        <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Suspense fallback={<Spinner />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  )
}

function Rail({ onClose }: { onClose?: () => void }) {
  const s = useSession()
  return (
    <nav aria-label="Principal" className="flex h-full flex-col bg-abyss text-white">
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <Logo light width={184} />
        {onClose && (
          <IconButton label="Cerrar menú" onClick={onClose} className="text-white/70 hover:bg-white/10 hover:text-white">
            <X className="size-5" />
          </IconButton>
        )}
      </div>

      <button
        onClick={() => s.setScope(null)}
        className="press group mx-3 mb-4 flex items-center gap-3 rounded-md border border-white/12 bg-white/[0.06] px-3 py-2.5 text-left hover:bg-white/[0.1]"
        title="Cambiar negocio o local"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-celeste font-display text-lg font-black text-abyss">
          {initials(s.scope?.business.name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{s.scope?.business.name}</span>
          <span className="block truncate text-xs text-white/65">{s.scope?.branch.name}</span>
        </span>
        <ChevronsUpDown className="size-4 text-white/50 group-hover:text-white/80" aria-hidden />
      </button>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV.map((g) => {
          const items = g.items.filter((i) => visible(i, s))
          if (!items.length) return null
          return (
            <div key={g.group} className="mb-5">
              <p className="px-3 pb-1.5 text-[11px] font-bold tracking-[0.12em] text-white/45 uppercase">{g.group}</p>
              <ul className="space-y-0.5">
                {items.map((i) => (
                  <li key={i.to}>
                    <NavLink
                      to={i.to}
                      className={({ isActive }) =>
                        cx(
                          'press flex h-10 items-center gap-3 rounded-md px-3 text-[14.5px] font-medium',
                          isActive ? 'bg-white text-abyss' : 'text-white/78 hover:bg-white/[0.08] hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <i.icon className={cx('size-[18px]', isActive ? 'text-cobalt' : 'text-white/60')} aria-hidden />
                          {i.label}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </div>

      <div className="relative overflow-hidden border-t border-white/10 px-5 pt-4 pb-10 text-xs text-white/55">
        <p>
          Rol en este local: <span className="font-semibold text-celeste">{s.permsLoading ? '…' : roleLabel[s.role]}</span>
        </p>
        <p className="mt-1.5 flex items-center gap-1.5">
          <PeruFlag /> Hecho en Tarapoto, Perú
        </p>
        <p className="mt-1.5">
          <Link to="/terminos" className="hover:text-white hover:underline">Términos</Link> ·{' '}
          <Link to="/privacidad" className="hover:text-white hover:underline">Privacidad</Link>
        </p>
        <SeaBand className="absolute inset-x-0 bottom-0 h-8" />
      </div>
    </nav>
  )
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="no-print sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-ground/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <IconButton label="Abrir menú" onClick={onMenu} className="lg:hidden">
        <Menu className="size-5" />
      </IconButton>
      <div className="lg:hidden">
        <Logo width={132} />
      </div>
      <Clock />
      <div className="ml-auto flex items-center gap-1.5">
        <Notifications />
        <ProfileMenu />
      </div>
    </header>
  )
}

function Clock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return (
    <p className="hidden text-sm text-ink-2 sm:block">
      <span className="font-semibold text-ink">{cap(now.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' }))}</span>
      <span className="mx-2 text-line">|</span>
      <span className="num">{now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</span>
    </p>
  )
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function useOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut()
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onOut()
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => {
      document.removeEventListener('mousedown', h)
      document.removeEventListener('keydown', k)
    }
  }, [ref, onOut, active])
}

function Notifications() {
  const s = useSession()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, () => setOpen(false), open)
  const enabled = s.can('PEDIDOS') || s.can('COBRAR')
  const orders = useOrdersSafe(enabled)
  const alerts = useMemo(() => {
    const list = orders ?? []
    const ready = list.filter((o) => o.status === 'LISTO').map((o) => ({ o, text: 'Listo para entregar', tone: 'limon' as const }))
    const toCharge = list.filter((o) => o.status === 'ENTREGADO').map((o) => ({ o, text: 'Entregado, falta cobrar', tone: 'aji' as const }))
    const draft = list.filter((o) => o.status === 'ABIERTO').map((o) => ({ o, text: 'Sin enviar a cocina', tone: 'cian' as const }))
    return [...ready, ...toCharge, ...draft].slice(0, 12)
  }, [orders])

  return (
    <div ref={ref} className="relative">
      <IconButton label={`Avisos (${alerts.length})`} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        <Bell className="size-5" />
        {alerts.length > 0 && (
          <span className="absolute top-1.5 right-1.5 grid min-w-4.5 place-items-center rounded-full bg-chicha px-1 text-[10px] leading-4.5 font-bold text-white">
            {alerts.length}
          </span>
        )}
      </IconButton>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: 'top right' }}
            className="absolute right-0 mt-2 w-[340px] overflow-hidden rounded-lg border border-line bg-surface shadow-pop"
          >
            <p className="border-b border-line-2 px-4 py-3 text-sm font-bold">Avisos del local</p>
            {alerts.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-ink-3">Todo al día. No hay pedidos esperando.</p>
            ) : (
              <ul className="max-h-[360px] overflow-y-auto py-1">
                {alerts.map(({ o, text, tone }) => (
                  <li key={o.id}>
                    <button
                      onClick={() => {
                        setOpen(false)
                        nav(o.status === 'ENTREGADO' && s.can('COBRAR') ? `/caja/cobrar/${o.id}` : `/pedidos/${o.id}`)
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-cobalt-50"
                    >
                      <OrderTag number={o.number} tone={tone} size="sm" />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="block font-semibold text-ink">{text}</span>
                        <span className="text-ink-3">{orderStatusLabel[o.status]}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function useOrdersSafe(enabled: boolean) {
  const q = useOrders({ live: true })
  return enabled ? q.data : []
}

function ProfileMenu() {
  const s = useSession()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useOutside(ref, () => setOpen(false), open)
  const name = s.user?.userName ?? s.user?.email ?? 'Usuario'
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="press flex items-center gap-2.5 rounded-md py-1.5 pr-2.5 pl-1.5 hover:bg-cobalt-50"
      >
        <span className="grid size-8 place-items-center rounded-full bg-cobalt text-xs font-bold text-white">{initials(name)}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-[160px] truncate text-sm font-semibold">{name}</span>
          <span className="block text-xs text-ink-3">{s.isSuperAdmin ? 'Superadministrador' : roleLabel[s.role]}</span>
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: 'top right' }}
            className="absolute right-0 mt-2 w-64 overflow-hidden rounded-lg border border-line bg-surface shadow-pop"
          >
            <div className="border-b border-line-2 px-4 py-3">
              <p className="truncate text-sm font-bold">{name}</p>
              <p className="truncate text-xs text-ink-3">{s.user?.email}</p>
              <p className="mt-2 text-xs text-ink-2">
                {s.scope?.business.name} · {s.scope?.branch.name}
              </p>
            </div>
            <button onClick={() => s.setScope(null)} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-cobalt-50">
              <ChevronsUpDown className="size-4 text-ink-3" /> Cambiar negocio o local
            </button>
            <button onClick={() => s.logout()} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-chicha-ink hover:bg-chicha-bg">
              <LogOut className="size-4" /> Cerrar sesión
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
