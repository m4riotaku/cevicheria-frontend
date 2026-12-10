import { useEffect, useMemo, useState } from 'react'
import { useQueries } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { ChefHat, Flame, Check, Maximize2, Fish } from 'lucide-react'
import { api } from '../lib/api'
import { useScope, useSession } from '../lib/session'
import { useAction, useAreas, useOrders, useTables } from '../lib/queries'
import type { OrderItem } from '../lib/types'
import { Button, cx, Empty, ErrorNote, PageHeader, Segmented, Spinner } from '../components/ui'
import { channelLabel } from '../lib/format'

export default function Cocina() {
  const { b, br } = useScope()
  const s = useSession()
  const areas = useAreas()
  const orders = useOrders({ live: true })
  const tables = useTables()
  const active = useMemo(() => (areas.data ?? []).filter((a) => a.active), [areas.data])
  const [area, setArea] = useState<string>('all')

  const queues = useQueries({
    queries: active.map((a) => ({
      queryKey: ['kitchen', b, br, a.id],
      queryFn: () => api.get<OrderItem[]>('/orders-kitchen/queue', { businessId: b, branchId: br, areaId: a.id }),
      refetchInterval: 5_000,
    })),
  })

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const items = queues.flatMap((q, i) => (q.data ?? []).map((it) => ({ ...it, areaName: active[i]?.name ?? '' })))


  const tickets = useMemo(() => {
    const filtered = items.filter((it) => area === 'all' || String(it.preparationAreaId) === area)
    const m = new Map<number, typeof filtered>()
    for (const it of filtered) m.set(it.orderId, [...(m.get(it.orderId) ?? []), it])
    return [...m.entries()].sort((a, b) => Math.min(...a[1].map((i) => i.id)) - Math.min(...b[1].map((i) => i.id)))
  }, [items, area])

  const inv = [['kitchen'], ['orders'], ['order-items'], ['order']]
  const move = useAction(
    async ({ list, status }: { list: OrderItem[]; status: 'PREPARANDO' | 'LISTO' }) => {
      for (const it of list) await api.put(`/orders-kitchen/items/${it.id}/status`, { status, preparedByEmployeeId: null }, { businessId: b, branchId: br })
    },
    { invalidate: inv },
  )

  const loading = areas.isLoading || queues.some((q) => q.isLoading)
  const error = areas.error ?? queues.find((q) => q.error)?.error
  const canMove = s.can('PREPARACION')

  return (
    <>
      <PageHeader
        title="Cocina"
        description="Comandas en orden de llegada. Marca cuando empiezas y cuando el plato está listo."
        actions={
          <Button variant="secondary" icon={<Maximize2 className="size-4" />} onClick={() => document.documentElement.requestFullscreen?.()}>
            Pantalla completa
          </Button>
        }
      />
      {active.length > 1 && (
        <Segmented
          className="mb-5"
          value={area}
          onChange={setArea}
          options={[
            { value: 'all', label: `Todas · ${items.length}` },
            ...active.map((a) => ({ value: String(a.id), label: `${a.name} · ${items.filter((i) => i.preparationAreaId === a.id).length}` })),
          ]}
        />
      )}
      {loading ? (
        <Spinner label="Cargando comandas" />
      ) : error ? (
        <ErrorNote error={error} />
      ) : !active.length ? (
        <div className="rounded-lg border border-line bg-surface">
          <Empty icon={<ChefHat className="size-5" />} title="No hay áreas de preparación">Créalas en Gestión → Mesas y cocina.</Empty>
        </div>
      ) : !tickets.length ? (
        <div className="rounded-lg border border-dashed border-line bg-surface">
          <Empty icon={<Fish className="fish-bob size-5" />} title="Sin comandas pendientes">El mar está en calma. Cuando un mozo envíe un pedido, aparecerá aquí.</Empty>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          <AnimatePresence>
            {tickets.map(([orderId, list]) => {
              const o = orders.data?.find((x) => x.id === orderId)
              const preparing = list.some((i) => i.status === 'PREPARANDO')
              const minutes = Math.floor((now - Math.min(...list.map(i => i.confirmedAt ? Date.parse(i.confirmedAt) || now : now))) / 60_000)
              const late = minutes >= 15
              const tone = late ? 'chicha' : preparing ? 'aji' : 'cian'
              const where = o ? (o.salesChannel === 'MESA' ? `Mesa ${tables.data?.find((t) => t.id === o.tableId)?.number ?? ''}` : channelLabel[o.salesChannel]) : ''
              const queued = list.filter((i) => i.status === 'CONFIRMADO')
              const cooking = list.filter((i) => i.status === 'PREPARANDO')
              return (
                <motion.article
                  key={orderId}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                  className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-raise"
                >
                  {/* Firma chicha: banda fluorescente con el número gigante */}
                  <header className={cx('flex items-end justify-between gap-3 px-4 pt-3 pb-2.5', { cian: 'bg-cian', aji: 'bg-aji', chicha: 'bg-chicha text-white' }[tone])}>
                    <span className={cx('chicha-band num min-w-0 truncate text-current', String(o?.number ?? orderId).length > 5 ? 'text-4xl' : 'text-6xl')}>
                      <span className="opacity-50">#</span>
                      {o?.number ?? orderId}
                    </span>
                    <span className="shrink-0 pb-1 text-right text-sm leading-tight font-bold">
                      {where}
                      <span className="block font-semibold opacity-75">{late ? `${minutes} min · demorado` : preparing ? 'Preparando' : 'Nuevo'}</span>
                    </span>
                  </header>
                  {o?.notes && <p className="border-b border-line-2 bg-aji-bg px-4 py-2 text-sm font-semibold text-aji-ink">{o.notes}</p>}
                  <ul className="flex-1 divide-y divide-line-2">
                    {list.map((it) => (
                      <li key={it.id} className="flex items-center gap-3 px-4 py-3">
                        <span className="num w-9 shrink-0 text-center font-display text-3xl leading-none font-black text-cobalt">{Number(it.quantity)}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[17px] leading-snug font-bold">{it.description}</span>
                          {it.preparationNote && <span className="block text-[15px] font-bold break-words text-chicha-ink">{it.preparationNote}</span>}
                          <span className="text-xs text-ink-3">{it.areaName}</span>
                        </span>
                        {canMove && list.length > 1 && it.status === 'PREPARANDO' && <Button variant="secondary" size="sm" loading={move.isPending} onClick={() => move.mutate({list:[it],status:'LISTO'})}>Listo</Button>}
                        {it.status === 'PREPARANDO' ? <Flame className="size-5 text-aji" aria-label="Preparando" /> : null}
                      </li>
                    ))}
                  </ul>
                  {canMove && (
                    <footer className="grid grid-cols-1 gap-2 border-t border-line-2 p-3">
                      {queued.length > 0 && (
                        <Button variant="secondary" size="lg" icon={<Flame className="size-4.5" />} loading={move.isPending} onClick={() => move.mutate({ list: queued, status: 'PREPARANDO' })}>
                          Empezar {queued.length > 1 ? `(${queued.length})` : ''}
                        </Button>
                      )}
                      {cooking.length > 0 && (
                        <Button variant="signal" size="lg" icon={<Check className="size-4.5" />} loading={move.isPending} onClick={() => move.mutate({ list: cooking, status: 'LISTO' })}>
                          Listo {cooking.length > 1 ? `(${cooking.length})` : ''}
                        </Button>
                      )}
                    </footer>
                  )}
                </motion.article>
              )
            })}
          </AnimatePresence>
        </div>
      )}
      <p className="mt-6 text-xs text-ink-3">
        Listos para entregar: {(orders.data ?? []).filter(o => o.status === 'LISTO').map(o => '#' + o.number).join(', ') || 'Ninguno'}
      </p>
    </>
  )
}
