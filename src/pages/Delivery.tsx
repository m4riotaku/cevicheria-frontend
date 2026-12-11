import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bike, MapPin, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { useScope, useSession } from '../lib/session'
import { useAction, useDeliveries, useOrders, useZones } from '../lib/queries'
import type { Delivery, DeliveryStatus, Order } from '../lib/types'
import { Badge, Button, cx, Dialog, Empty, ErrorNote, Field, Input, OrderTag, PageHeader, Panel, Spinner, Table, type Tone } from '../components/ui'
import { deliveryStatusLabel, orderStatusLabel, soles, shortTime } from '../lib/format'
import { DateFilter, FilterBar, inRange, matches, ResultCount, SearchInput, useDateRange } from '../components/Filters'

const COLS: { key: DeliveryStatus[]; title: string; tone: Tone }[] = [
  { key: ['PENDIENTE', 'ASIGNADO', 'FALLIDO'], title: 'Por despachar', tone: 'aji' },
  { key: ['EN_RUTA'], title: 'En ruta', tone: 'cian' },
  { key: ['ENTREGADO'], title: 'Entregados', tone: 'limon' },
]

export default function DeliveryPage() {
  const s = useSession()
  const nav = useNavigate()
  const deliveries = useDeliveries()
  const orders = useOrders({ live: true })
  const zones = useZones()
  const [zoneOpen, setZoneOpen] = useState(false)
  const [q, setQ] = useState('')
  const [range, setRange] = useDateRange('hoy')
  const orderOf = (id: number) => orders.data?.find((x) => x.id === id)
  const visible = (deliveries.data ?? []).filter((d) => {
    // Un pedido anulado ya no se despacha ni se cobra.
    if (orderOf(d.orderId)?.status === 'ANULADO') return false
    // Los entregados se filtran por fecha de entrega; los pendientes y en ruta se ven siempre.
    if (d.status === 'ENTREGADO' && !inRange(d.deliveredAt ?? d.createdAt, range)) return false
    return matches(q, orderOf(d.orderId)?.number, orderOf(d.orderId)?.contactName, d.address, d.addressReference, d.driverName, deliveryStatusLabel[d.status])
  })

  const pendingSchedule = (orders.data ?? []).filter(
    (o) => o.salesChannel === 'DELIVERY' && !['ABIERTO', 'ANULADO', 'CERRADO'].includes(o.status) && !(deliveries.data ?? []).some((d) => d.orderId === o.id),
  )

  return (
    <>
      <PageHeader
        title="Delivery"
        description="Despacha cuando la cocina marque el pedido listo y registra la entrega."
        actions={
          s.isAdmin && (
            <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setZoneOpen(true)}>
              Nueva zona
            </Button>
          )
        }
      />
      {pendingSchedule.length > 0 && (
        <div className="mb-5 rounded-lg border border-aji/40 bg-aji-bg p-4">
          <p className="mb-2 text-sm font-semibold text-aji-ink">Pedidos delivery sin envío programado</p>
          <div className="flex flex-wrap gap-2">
            {pendingSchedule.map((o) => (
              <button key={o.id} onClick={() => nav(`/pedidos/${o.id}`)} className="press flex items-center gap-2 rounded-md bg-surface px-3 py-2 text-sm font-semibold hover:shadow-raise">
                <OrderTag number={o.number} size="sm" tone="aji" /> Programar envío
              </button>
            ))}
          </div>
        </div>
      )}
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="N.° de pedido, cliente, dirección o repartidor" />
        <DateFilter value={range} onChange={setRange} presets={['hoy', 'ayer', '7d', '30d', 'todo', 'rango']} />
        <ResultCount shown={visible.length} total={(deliveries.data ?? []).length} noun="envíos" />
      </FilterBar>
      {deliveries.isLoading ? (
        <Spinner />
      ) : deliveries.isError ? (
        <ErrorNote error={deliveries.error} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {COLS.map((c) => {
            const list = visible.filter((d) => c.key.includes(d.status)).sort((a, b) => b.id - a.id)
            return (
              <section key={c.title} className="rounded-lg border border-line bg-surface">
                <header className="flex items-center justify-between border-b border-line-2 px-4 py-3">
                  <h2 className="font-bold">{c.title}</h2>
                  <Badge tone={c.tone}>{list.length}</Badge>
                </header>
                <div className="space-y-3 p-3">
                  {!list.length ? <p className="px-2 py-6 text-center text-sm text-ink-3">Vacío</p> : list.slice(0, 30).map((d) => <DeliveryCard key={d.id} d={d} o={orderOf(d.orderId)} />)}
                  {list.length > 30 && <p className="px-2 pb-2 text-center text-xs text-ink-3">Mostrando 30 de {list.length}. Usa la búsqueda o el periodo para acotar.</p>}
                </div>
              </section>
            )
          })}
        </div>
      )}

      <Panel title="Zonas de reparto" className="mt-6" bodyClass="p-0">
        {!(zones.data ?? []).length ? (
          <Empty icon={<MapPin className="size-5" />} title="Sin zonas">Crea al menos una zona con su tarifa para programar envíos.</Empty>
        ) : (
          <Table head={['Zona', 'Tarifa', 'Pedido mínimo', 'Tiempo', 'Estado']}>
            {(zones.data ?? []).map((z) => (
              <tr key={z.id}>
                <td className="font-semibold">{z.name}</td>
                <td className="num">{soles(z.fee)}</td>
                <td className="num">{soles(z.minimumOrderAmount)}</td>
                <td>{z.estimatedMinutes ? `${z.estimatedMinutes} min` : '—'}</td>
                <td>
                  <Badge tone={z.active ? 'limon' : 'neutral'}>{z.active ? 'Activa' : 'Inactiva'}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <ZoneDialog open={zoneOpen} onClose={() => setZoneOpen(false)} />
    </>
  )
}

function DeliveryCard({ d, o }: { d: Delivery; o?: Order }) {
  const { b } = useScope()
  const nav = useNavigate()
  const canCharge = useSession().can('COBRAR')
  const paid = d.outstandingAmount != null && Number(d.outstandingAmount) === 0
  const [driver, setDriver] = useState(d.driverName ?? '')
  const move = useAction(
    (status: DeliveryStatus) => api.put(`/deliveries/${d.id}`, { status, driverName: driver.trim() || null }, { businessId: b }),
    { invalidate: [['deliveries'], ['orders'], ['order']], success: 'Envío actualizado' },
  )
  const next: { status: DeliveryStatus; label: string } | null =
    d.status === 'PENDIENTE' || d.status === 'ASIGNADO' || d.status === 'FALLIDO'
      ? { status: d.status === 'FALLIDO' ? 'ASIGNADO' : 'EN_RUTA', label: d.status === 'FALLIDO' ? 'Reasignar' : 'Despachar' }
      : d.status === 'EN_RUTA'
        ? { status: 'ENTREGADO', label: 'Marcar entregado' }
        : null
  const notReady = next?.status === 'EN_RUTA' && o?.status !== 'LISTO'
  return (
    <article className="rounded-md border border-line p-3">
      <div className="flex items-start justify-between gap-2">
        <button onClick={() => nav(`/pedidos/${d.orderId}`)}>
          <OrderTag number={o?.number ?? d.orderId} size="sm" tone={d.status === 'ENTREGADO' ? 'limon' : d.status === 'EN_RUTA' ? 'cian' : 'aji'} />
        </button>
        <Badge tone={d.status === 'FALLIDO' ? 'chicha' : 'neutral'}>{deliveryStatusLabel[d.status]}</Badge>
      </div>
      {o?.contactName && <p className="mt-2 text-sm text-ink-2">{o.contactName}{o.contactPhone ? ` · ${o.contactPhone}` : ''}</p>}
      <p className={cx('text-sm font-semibold', !o?.contactName && 'mt-2')}>{d.address}</p>
      {d.addressReference && <p className="text-xs text-ink-3">{d.addressReference}</p>}
      <p className="mt-1 text-xs text-ink-2">
        Envío {soles(d.deliveryFeeSnapshot)} · {o ? orderStatusLabel[o.status] : ''} {d.dispatchedAt ? `· salió ${shortTime(d.dispatchedAt)}` : ''}
      </p>
      <p className="mt-2 text-sm font-semibold">{paid ? 'Pagado · no cobrar al entregar' : d.outstandingAmount == null ? 'Verificar saldo en caja' : 'Por cobrar: ' + soles(d.outstandingAmount)}</p>
      {canCharge && !paid && <Button size="sm" variant="secondary" onClick={() => nav(`/caja/cobrar/${d.orderId}`)}>Consultar saldo y cobrar</Button>}
      {next && (
        <div className="mt-3 space-y-2">
          {next.status !== 'ENTREGADO' && (
            <Input value={driver} onChange={(e) => setDriver(e.target.value)} placeholder="Repartidor" className="h-9 text-sm" aria-label="Repartidor" />
          )}
          <div className="flex gap-2">
            <Button size="sm" className="flex-1" variant={next.status === 'ENTREGADO' ? 'signal' : 'primary'} icon={<Bike className="size-4" />} disabled={notReady || (next.status === 'EN_RUTA' && !driver.trim())} loading={move.isPending} onClick={() => move.mutate(next.status)}>
              {next.label}
            </Button>
            {d.status === 'EN_RUTA' && (
              <Button size="sm" variant="danger" loading={move.isPending} onClick={() => move.mutate('FALLIDO')}>
                Falló
              </Button>
            )}
          </div>
          {notReady && <p className={cx('text-xs text-aji-ink')}>Espera a que la cocina marque todo listo.</p>}
        </div>
      )}
    </article>
  )
}

function ZoneDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { b, br } = useScope()
  const [name, setName] = useState('')
  const [fee, setFee] = useState('5')
  const [min, setMin] = useState('0')
  const [mins, setMins] = useState('30')
  const act = useAction(
    () => api.post('/delivery-zones', { businessId: b, branchId: br, name: name.trim(), active: true, fee: Number(fee), minimumOrderAmount: Number(min), estimatedMinutes: Number(mins) }),
    { invalidate: [['zones']], success: 'Zona creada', onSuccess: () => { setName(''); onClose() } },
  )
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nueva zona de reparto"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!name.trim() || Number(fee) < 0}>
            Crear zona
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Tarapoto centro" />}</Field>
        <Field label="Tarifa (S/)">{(id) => <Input id={id} type="number" min={0} step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} />}</Field>
        <Field label="Pedido mínimo (S/)">{(id) => <Input id={id} type="number" min={0} value={min} onChange={(e) => setMin(e.target.value)} />}</Field>
        <Field label="Tiempo estimado (min)">{(id) => <Input id={id} type="number" min={1} value={mins} onChange={(e) => setMins(e.target.value)} />}</Field>
      </div>
    </Dialog>
  )
}
