import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Anchor, Bike, ShoppingBag, Users } from 'lucide-react'
import { WaveRule } from '../components/Sea'
import { useOrders, useTables } from '../lib/queries'
import type { DiningTable, Order, SalesChannel } from '../lib/types'
import { Badge, Button, cx, Empty, ErrorNote, OrderTag, PageHeader, Spinner } from '../components/ui'
import NewOrder from '../components/NewOrder'
import { orderStatusLabel, soles } from '../lib/format'
import { useSession } from '../lib/session'

const OPEN: Order['status'][] = ['SOLICITADO', 'ABIERTO', 'CONFIRMADO', 'PREPARANDO', 'LISTO', 'ENTREGADO']

export default function Salon() {
  const nav = useNavigate()
  const s = useSession()
  const tables = useTables(true)
  const orders = useOrders({ live: true })
  const [table, setTable] = useState<DiningTable | null>(null)
  const [channel, setChannel] = useState<SalesChannel | null>(null)

  const byTable = useMemo(() => {
    const m = new Map<number, Order>()
    for (const o of orders.data ?? []) if (o.tableId && OPEN.includes(o.status)) m.set(o.tableId, o)
    return m
  }, [orders.data])

  const zones = useMemo(() => {
    const m = new Map<string, DiningTable[]>()
    for (const t of (tables.data ?? []).filter((t) => t.status !== 'INACTIVA').sort((a, b) => a.number.localeCompare(b.number, 'es', { numeric: true }))) {
      const z = t.zone || 'Salón'
      m.set(z, [...(m.get(z) ?? []), t])
    }
    return [...m.entries()]
  }, [tables.data])

  const free = (tables.data ?? []).filter((t) => t.status === 'DISPONIBLE').length
  const total = (tables.data ?? []).filter((t) => t.status !== 'INACTIVA').length

  return (
    <>
      <PageHeader
        title="Salón"
        description={total ? `${free} de ${total} mesas libres. Toca una mesa libre para abrir su pedido.` : undefined}
        actions={
          s.can('PEDIDOS') && (
            <>
              <Button variant="secondary" icon={<ShoppingBag className="size-4" />} onClick={() => setChannel('LLEVAR')}>
                Para llevar
              </Button>
              <Button variant="secondary" icon={<Bike className="size-4" />} onClick={() => setChannel('DELIVERY')}>
                Delivery
              </Button>
            </>
          )
        }
      />
      <div className="mb-5 flex flex-wrap gap-3 text-sm text-ink-2">
        <Legend cls="bg-surface border-line" label="Libre" />
        <Legend cls="bg-cobalt border-cobalt" label="Ocupada" />
        <Legend cls="bg-limon border-limon" label="Plato listo" />
        <Legend cls="bg-aji border-aji" label="Por cobrar" />
        <Legend cls="bg-cian-bg border-cian" label="Reservada" />
      </div>

      {tables.isLoading ? (
        <Spinner />
      ) : tables.isError ? (
        <ErrorNote error={tables.error} />
      ) : !total ? (
        <div className="rounded-lg border border-line bg-surface">
          <Empty icon={<Anchor className="size-5" />} title="Este local aún no tiene mesas">
            {s.isAdmin ? 'Créalas en Gestión → Mesas y cocina.' : 'Pide al administrador que registre las mesas.'}
          </Empty>
        </div>
      ) : (
        <div className="space-y-8">
          {zones.map(([zone, list]) => (
            <section key={zone}>
              <h2 className="mb-3 text-sm font-bold tracking-wide text-ink-3 uppercase">{zone}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
                {list.map((t) => {
                  const o = byTable.get(t.id)
                  const state = o ? (o.status === 'LISTO' ? 'ready' : o.status === 'ENTREGADO' ? 'charge' : 'busy') : t.status === 'RESERVADA' ? 'reserved' : t.status === 'OCUPADA' ? 'busy' : 'free'
                  return (
                    <button
                      key={t.id}
                      onClick={() => (o ? nav(`/pedidos/${o.id}`) : t.status === 'DISPONIBLE' && s.can('PEDIDOS') ? setTable(t) : undefined)}
                      className={cx(
                        'press group relative flex aspect-[4/3] flex-col justify-between rounded-lg border-2 p-3.5 text-left',
                        state === 'free' && 'border-line bg-surface hover:border-cobalt',
                        state === 'busy' && 'border-cobalt bg-cobalt text-white',
                        state === 'ready' && 'border-limon bg-limon text-abyss',
                        state === 'charge' && 'border-aji bg-aji text-abyss',
                        state === 'reserved' && 'border-cian bg-cian-bg text-cian-ink',
                      )}
                    >
                      <div className="flex items-start justify-between">
                        <span className="font-display text-5xl leading-none font-black">{t.number}</span>
                        <span className={cx('flex items-center gap-1 text-xs font-semibold', state === 'free' ? 'text-ink-3' : 'opacity-80')}>
                          <Users className="size-3.5" /> {o?.guestCount ?? t.capacity}
                        </span>
                      </div>
                      {o ? (
                        <div className="text-sm leading-tight">
                          <span className="font-bold">#{o.number}</span> · {orderStatusLabel[o.status]}
                          <span className="num block font-semibold">{soles(o.total)}</span>
                        </div>
                      ) : (
                        <span className="flex items-end justify-between text-sm font-semibold">
                          {state === 'reserved' ? 'Reservada' : state === 'busy' ? 'Ocupada' : 'Libre'}
                          {state === 'free' && <WaveRule className="w-12 opacity-60 transition-opacity group-hover:opacity-100" />}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <TakeAwayStrip orders={orders.data} />

      <NewOrder open={!!table} table={table} onClose={() => setTable(null)} />
      <NewOrder open={!!channel} channel={channel ?? 'LLEVAR'} onClose={() => setChannel(null)} />
    </>
  )
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={cx('size-3.5 rounded-[4px] border-2', cls)} /> {label}
    </span>
  )
}

function TakeAwayStrip({ orders }: { orders?: Order[] }) {
  const nav = useNavigate()
  const list = (orders ?? []).filter((o) => o.salesChannel !== 'MESA' && OPEN.includes(o.status))
  if (!list.length) return null
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-sm font-bold tracking-wide text-ink-3 uppercase">Para llevar y delivery en curso</h2>
      <div className="flex flex-wrap gap-3">
        {list.map((o) => (
          <button key={o.id} onClick={() => nav(`/pedidos/${o.id}`)} className="press flex items-center gap-3 rounded-md border border-line bg-surface px-3 py-2.5 hover:border-cobalt">
            <OrderTag number={o.number} tone={o.salesChannel === 'DELIVERY' ? 'aji' : 'cian'} size="sm" />
            <span className="text-left text-sm">
              <span className="block max-w-[180px] truncate font-semibold">{o.contactName || (o.salesChannel === 'DELIVERY' ? 'Delivery' : 'Para llevar')}</span>
              {o.contactName && <span className="block text-xs text-ink-3">{o.salesChannel === 'DELIVERY' ? 'Delivery' : 'Para llevar'}</span>}
              <Badge tone="neutral">{orderStatusLabel[o.status]}</Badge>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
