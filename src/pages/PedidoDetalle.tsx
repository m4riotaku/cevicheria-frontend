import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Bike, ChefHat, Minus, Plus, Search, Send, Trash2, Wallet, XCircle, Check, Waves, Fish } from 'lucide-react'
import { categoryIcon } from '../components/Sea'
import { DishPhoto } from '../components/DishPhoto'
import { matches } from '../components/Filters'
import { api } from '../lib/api'
import { useScope, useSession } from '../lib/session'
import { useAction, useDeliveries, useMenu, useOrder, useOrderItems, useTables, useZones } from '../lib/queries'
import type { BranchProduct, OrderItem } from '../lib/types'
import { Badge, Button, cx, Dialog, Empty, ErrorNote, Field, Input, itemTone, orderTone, OrderTag, Select, Spinner, Textarea } from '../components/ui'
import { isValidPhone, PHONE_ERROR } from '../lib/peru'
import { finalFee, channelLabel, itemStatusLabel, orderStatusLabel, soles } from '../lib/format'

export default function PedidoDetalle() {
  const { id } = useParams()
  const orderId = Number(id)
  const { b, br } = useScope()
  const s = useSession()
  const nav = useNavigate()
  const order = useOrder(orderId)
  const items = useOrderItems(orderId, true)
  const tables = useTables()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [adding, setAdding] = useState(false)

  const o = order.data
  const editable = o?.status === 'ABIERTO' || o?.status === 'SOLICITADO'
  const live = (items.data ?? []).filter((i) => i.status !== 'ANULADO')
  // El cliente puede pedir algo más mientras siga en el local; el servidor rechaza si ya pagó.
  const extra = !!o && s.can('PEDIDOS') && (['CONFIRMADO', 'PREPARANDO', 'LISTO'].includes(o.status) || (o.status === 'ENTREGADO' && o.salesChannel === 'MESA'))
  const unsent = live.filter((i) => i.status === 'PENDIENTE').reduce((t, i) => t + Number(i.quantity), 0)
  const units = live.reduce((t, i) => t + Number(i.quantity), 0)
  const table = tables.data?.find((t) => t.id === o?.tableId)
  const inv = [['order', b, br, orderId], ['order-items', b, br, orderId], ['orders'], ['tables'], ['kitchen'], ['bill-of']]

  const confirm = useAction(() => api.put(`/orders/${orderId}/confirm`, undefined, { businessId: b, branchId: br }), {
    invalidate: inv,
    success: 'Comanda enviada a cocina',
    onSuccess: () => setAdding(false),
  })
  const deliverAll = useAction(
    async (list: OrderItem[]) => {
      for (const it of list) await api.put(`/orders-kitchen/items/${it.id}/status`, { status: 'ENTREGADO', preparedByEmployeeId: null }, { businessId: b, branchId: br })
    },
    { invalidate: inv, success: 'Platos entregados' },
  )
  const cancel = useAction((reason: string) => api.del(`/orders/${orderId}`, { businessId: b, branchId: br }, { reason }), {
    invalidate: inv,
    success: 'Pedido anulado',
    onSuccess: () => nav('/pedidos'),
  })

  if (order.isLoading) return <Spinner />
  if (order.isError || !o) return <ErrorNote error={order.error} />

  const ready = live.filter((i) => i.status === 'LISTO')
  const readyCount = ready.reduce((n, i) => n + Number(i.quantity), 0)

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
      {/* Carta */}
      <div className="min-w-0">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <Link to="/pedidos" className="press inline-grid size-10 place-items-center rounded-md border border-line bg-surface hover:bg-cobalt-50" aria-label="Volver a pedidos">
            <ArrowLeft className="size-5" />
          </Link>
          <OrderTag number={o.number} tone={editable ? 'aji' : o.status === 'LISTO' ? 'limon' : 'cian'} size="lg" />
          <div>
            <p className="text-lg font-bold">
              {o.salesChannel === 'MESA' ? `Mesa ${table?.number ?? ''}` : channelLabel[o.salesChannel]}
              {o.contactName && <span className="font-normal text-ink-3"> · {o.contactName}</span>}
              {o.salesChannel === 'MESA' && o.guestCount ? <span className="font-normal text-ink-3"> · {o.guestCount} {o.guestCount === 1 ? 'comensal' : 'comensales'}</span> : null}
            </p>
            <Badge tone={orderTone[o.status]} dot>
              {orderStatusLabel[o.status]}
            </Badge>
          </div>
        </div>
        {extra && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3">
            <p className="text-sm text-ink-2">{adding ? 'Elige los platos y luego envíalos a cocina.' : '¿El cliente quiere algo más?'}</p>
            <Button variant="secondary" icon={adding ? undefined : <Plus className="size-4" />} onClick={() => setAdding((v) => !v)}>
              {adding ? 'Ver avance del pedido' : 'Agregar más platos'}
            </Button>
          </div>
        )}
        {(editable && s.can('PEDIDOS')) || (extra && adding) ? (
          <MenuPicker orderId={orderId} channel={o.salesChannel} />
        ) : (
          <StatusPanel status={o.status} channel={o.salesChannel} orderId={orderId} />
        )}
      </div>

      {/* Ticket del pedido */}
      <aside id="comanda" className="scroll-mt-20 pb-20 xl:sticky xl:top-24 xl:self-start xl:pb-0">
        <div className="overflow-hidden rounded-lg border border-line bg-surface shadow-raise">
          <div className="flex items-center justify-between bg-abyss px-5 py-4 text-white">
            <p className="font-display text-2xl font-extrabold uppercase">Comanda</p>
            <span className="text-sm text-white/70">{units} {units === 1 ? 'plato' : 'platos'}</span>
          </div>
          {items.isLoading ? (
            <Spinner />
          ) : live.length === 0 ? (
            <Empty icon={<Fish className="size-5" />} title="Aún no hay platos">Elige platos de la carta para armar el pedido.</Empty>
          ) : (
            <ul className="max-h-[48vh] divide-y divide-line-2 overflow-y-auto">
              <AnimatePresence initial={false}>
                {live.map((it) => (
                  <ItemRow key={it.id} item={it} editable={it.status === 'PENDIENTE' && (extra || (editable && s.can('PEDIDOS')))} />
                ))}
              </AnimatePresence>
            </ul>
          )}
          <dl className="space-y-1.5 border-t border-dashed border-line px-5 py-4 text-sm">
            <Row label="Subtotal" value={soles(Number(o.total) - finalFee(o, live) + Number(o.discount))} />
            {Number(o.discount) > 0 && <Row label="Descuento" value={`− ${soles(o.discount)}`} />}
            {finalFee(o, live) > 0 && <Row label="Envío" value={soles(finalFee(o, live))} />}
            {Number(o.tax) > 0 && <Row label="IGV incluido" value={soles(o.tax)} />}
            <div className="flex items-baseline justify-between pt-2">
              <dt className="font-bold">Total</dt>
              <dd className="num font-display text-4xl font-black">{soles(o.total)}</dd>
            </div>
          </dl>
          {o.notes && <p className="mx-5 mb-4 rounded-md bg-aji-bg px-3 py-2 text-sm text-aji-ink">{o.notes}</p>}
          <div className="space-y-2 border-t border-line-2 p-4">
            {((editable && s.can('PEDIDOS')) || (extra && unsent > 0)) && (
              <Button size="lg" className="w-full" icon={<Send className="size-4.5" />} disabled={!live.length} loading={confirm.isPending} onClick={() => confirm.mutate(undefined)}>
                {editable ? 'Enviar a cocina' : `Enviar ${unsent} más a cocina`}
              </Button>
            )}
            {o.salesChannel !== 'DELIVERY' && ready.length > 0 && s.can('PEDIDOS') && (
              <Button size="lg" variant="signal" className="w-full" icon={<Check className="size-4.5" />} loading={deliverAll.isPending} onClick={() => deliverAll.mutate(ready)}>
                Entregar {readyCount} {readyCount === 1 ? 'plato listo' : 'platos listos'}
              </Button>
            )}
            {!editable && !['CERRADO', 'ANULADO'].includes(o.status) && s.can('COBRAR') && (
              <Button size="lg" variant={o.status === 'ENTREGADO' ? 'primary' : 'secondary'} className="w-full" icon={<Wallet className="size-4.5" />} disabled={unsent > 0} onClick={() => nav(`/caja/cobrar/${o.id}`)}>
                Cobrar {soles(o.total)}
              </Button>
            )}
            {!editable && unsent > 0 && <p className="text-center text-sm text-aji-ink">Envía o quita lo agregado antes de cobrar.</p>}
            {((editable && s.can('PEDIDOS')) || (!editable && !['CERRADO', 'ANULADO'].includes(o.status) && s.can('CONFIGURAR'))) && (
              <Button variant="ghost" className="w-full text-chicha-ink" icon={<XCircle className="size-4" />} onClick={() => setCancelOpen(true)}>
                Anular pedido
              </Button>
            )}
          </div>
        </div>
        {o.salesChannel === 'DELIVERY' && !['ANULADO', 'CERRADO'].includes(o.status) && <DeliveryBox key={o.id} initialAddress={o.deliveryAddress ?? ''} orderId={o.id} status={o.status} />}
      </aside>

      {/* Barra inferior en móvil: el total y la comanda siempre a mano */}
      <div className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur xl:hidden">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-3">{units} {units === 1 ? 'plato' : 'platos'}</p>
          <p className="num font-display text-2xl leading-none font-black">{soles(o.total)}</p>
        </div>
        <Button onClick={() => document.getElementById('comanda')?.scrollIntoView({ behavior: 'smooth' })}>Ver comanda</Button>
      </div>

      <CancelDialog open={cancelOpen} sent={!editable} onClose={() => setCancelOpen(false)} onConfirm={(r) => cancel.mutate(r)} loading={cancel.isPending} />
    </div>
  )
}

function DishIcon({ name }: { name?: string }) {
  const Icon = categoryIcon(name)
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-celeste-bg text-celeste-ink" aria-hidden>
      <Icon className="size-4" />
    </span>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-2">
      <dt>{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  )
}

function ItemRow({ item, editable }: { item: OrderItem; editable: boolean }) {
  const { b, br } = useScope()
  const inv = [['order-items', b, br, item.orderId], ['order', b, br, item.orderId], ['orders'], ['bill-of']]
  const update = useAction((qty: number) => api.put(`/orders/items/${item.id}`, { quantity: qty, preparationNote: item.preparationNote ?? null }, { businessId: b, branchId: br }), { invalidate: inv })
  const remove = useAction(() => api.del(`/orders/items/${item.id}`, { businessId: b, branchId: br }), { invalidate: inv })
  const [noteOpen, setNoteOpen] = useState(false)
  const [note, setNote] = useState(item.preparationNote ?? '')
  const saveNote = useAction(
    () => api.put(`/orders/items/${item.id}`, { quantity: item.quantity, preparationNote: note.trim() || null }, { businessId: b, branchId: br }),
    { invalidate: inv, onSuccess: () => setNoteOpen(false) },
  )
  const qty = Number(item.quantity)
  return (
    <motion.li layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }} className="px-5 py-3">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug">{item.description}</p>
          <p className="num text-sm text-ink-3">
            {soles(item.unitPrice)} c/u
          </p>
          {item.preparationNote && !noteOpen && <p className="mt-1 text-sm font-semibold break-words text-aji-ink">{item.preparationNote}</p>}
        </div>
        <span className="num font-semibold">{soles(item.total)}</span>
      </div>
      <div className="mt-2 flex items-center justify-between">
        {editable ? (
          <div className="flex items-center gap-1">
            <button aria-label="Quitar uno" className="press grid size-9 place-items-center rounded-sm border border-line hover:bg-cobalt-50 disabled:opacity-40" disabled={qty <= 1 || update.isPending} onClick={() => update.mutate(qty - 1)}>
              <Minus className="size-4" />
            </button>
            <span className="num w-8 text-center font-bold">{qty}</span>
            <button aria-label="Agregar uno" className="press grid size-9 place-items-center rounded-sm border border-line hover:bg-cobalt-50" disabled={update.isPending} onClick={() => update.mutate(qty + 1)}>
              <Plus className="size-4" />
            </button>
            <button aria-label="Quitar plato" className="press ml-1 grid size-9 place-items-center rounded-sm text-chicha-ink hover:bg-chicha-bg" disabled={remove.isPending} onClick={() => remove.mutate(undefined)}>
              <Trash2 className="size-4" />
            </button>
            <button type="button" aria-expanded={noteOpen} className="press h-9 rounded-sm px-2 text-sm font-semibold whitespace-nowrap text-cobalt hover:bg-cobalt-50" onClick={() => { setNote(item.preparationNote ?? ''); setNoteOpen((v) => !v) }}>
              {item.preparationNote ? 'Editar' : 'Nota'}
            </button>
          </div>
        ) : (
          <span className="num text-sm text-ink-2">× {qty}</span>
        )}
        <Badge tone={itemTone[item.status]}>{itemStatusLabel[item.status]}</Badge>
      </div>
      {editable && noteOpen && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            saveNote.mutate(undefined)
          }}
        >
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={150} autoFocus placeholder="Sin ají, sin cebolla, término…" aria-label={`Nota para cocina: ${item.description}`} className="h-9 min-w-0 text-sm" />
          <Button size="sm" type="submit" loading={saveNote.isPending}>Guardar</Button>
        </form>
      )}
    </motion.li>
  )
}

function MenuPicker({ orderId, channel }: { orderId: number; channel: string }) {
  const s = useSession()
  const { b, br } = useScope()
  const menu = useMenu()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('Todo')
  const [pending, setPending] = useState<number | null>(null)

  const list = useMemo(
    () => (menu.data ?? []).filter((p) => p.salesChannel === channel && p.visible && !p.blocked && p.product?.active !== false),
    [menu.data, channel],
  )
  const cats = useMemo(() => ['Todo', ...new Set(list.map((p) => p.product.category?.name ?? 'Carta'))], [list])
  const shown = list.filter((p) => (cat === 'Todo' || (p.product.category?.name ?? 'Carta') === cat) && matches(q, p.product.name, p.product.category?.name))

  const add = useAction(
    async (p: BranchProduct) => {
      // Tocar otra vez el mismo plato suma una unidad a su línea; los que llevan nota quedan aparte.
      const current = await api.get<OrderItem[]>(`/orders/${orderId}/items`, { businessId: b, branchId: br })
      const same = current.find((i) => i.productId === p.product.id && i.status === 'PENDIENTE' && !i.preparationNote)
      return same
        ? api.put(`/orders/items/${same.id}`, { quantity: Number(same.quantity) + 1, preparationNote: null }, { businessId: b, branchId: br })
        : api.post('/orders/items', { businessId: b, branchId: br, orderId, productId: p.product.id, quantity: 1, preparationNote: null })
    },
    {
      queue: `pedido-${orderId}`,
      invalidate: [['order-items', b, br, orderId], ['order', b, br, orderId], ['orders'], ['bill-of']],
      onSuccess: () => setPending(null),
    },
  )

  if (menu.isLoading) return <Spinner label="Cargando carta" />
  if (menu.isError) return <ErrorNote error={menu.error} />
  if (!list.length)
    return (
      <div className="rounded-lg border border-line bg-surface">
        <Empty title={`No hay platos con precio para ${channelLabel[channel]?.toLowerCase()}`}>{s.isAdmin ? 'Configura precios por canal en Gestión → Carta y precios.' : 'Pide al administrador que ponga los precios de este canal.'}</Empty>
      </div>
    )

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar plato" className="pl-9" aria-label="Buscar plato" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => {
            const Icon = c === 'Todo' ? Waves : categoryIcon(c)
            return (
              <button key={c} onClick={() => setCat(c)} className={cx('press inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold', c === cat ? 'bg-abyss text-white' : 'border border-line bg-surface text-ink-2 hover:bg-cobalt-50')}>
                <Icon className={cx('size-4', c === cat ? 'text-celeste' : 'text-cobalt')} aria-hidden />
                {c}
              </button>
            )
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
        {shown.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              setPending(p.id)
              add.mutate(p)
            }}
            aria-busy={add.isPending && pending === p.id}
            className="press group flex min-h-[132px] flex-col overflow-hidden rounded-lg border border-line bg-surface text-left hover:border-cobalt hover:shadow-raise aria-busy:opacity-60"
          >
            <DishPhoto url={p.product.imageUrl} className="h-24 w-full object-cover" />
            <span className="flex flex-1 flex-col p-3.5">
              <span className="flex items-start justify-between gap-2">
                <span className="font-semibold leading-snug">{p.product.name}</span>
                {!p.product.imageUrl && <DishIcon name={p.product.category?.name} />}
              </span>
              {p.product.description && <span className="mt-1 line-clamp-2 text-xs text-ink-3">{p.product.description}</span>}
              <span className="mt-auto flex items-end justify-between pt-3">
                <span className="num font-display text-2xl font-extrabold text-cobalt">{soles(p.price)}</span>
                <span className="grid size-8 place-items-center rounded-full bg-cobalt-50 text-cobalt transition-colors group-hover:bg-cobalt group-hover:text-white">
                  <Plus className="size-4" />
                </span>
              </span>
            </span>
          </button>
        ))}
      </div>
      {!shown.length && <p className="py-8 text-center text-sm text-ink-3">Ningún plato coincide con la búsqueda.</p>}
    </div>
  )
}

function StatusPanel({ status, channel, orderId }: { status: string; channel: string; orderId: number }) {
  const steps = ['ABIERTO', 'CONFIRMADO', 'PREPARANDO', 'LISTO', 'ENTREGADO', 'CERRADO']
  const labels = ['Tomado', 'En cola', 'Preparando', 'Listo', channel === 'DELIVERY' ? 'Entregado al cliente' : 'Servido', 'Cobrado y cerrado']
  const idx = steps.indexOf(status)
  return (
    <div className="rounded-lg border border-line bg-surface p-6">
      {status === 'ANULADO' ? (
        <p className="font-semibold text-chicha-ink">Este pedido fue anulado.</p>
      ) : (
        <>
          <p className="mb-5 font-semibold">Recorrido del pedido</p>
          <ol className="grid gap-3 sm:grid-cols-6">
            {labels.map((l, i) => (
              <li key={l} className="flex items-center gap-2 sm:flex-col sm:items-start">
                <span className={cx('h-2 w-10 rounded-full sm:w-full', i <= idx ? (i === idx ? 'bg-celeste' : 'bg-cobalt') : 'bg-line')} />
                <span className={cx('text-sm', i === idx ? 'font-bold text-ink' : i < idx ? 'text-ink-2' : 'text-ink-3')}>{l}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-sm text-ink-2">
            {status === 'CONFIRMADO' || status === 'PREPARANDO'
              ? 'La cocina está trabajando este pedido. Los platos se marcan listos desde la pantalla de cocina.'
              : status === 'LISTO'
                ? channel === 'DELIVERY'
                  ? 'Todo listo. Despacha el envío desde Delivery.'
                  : channel === 'LLEVAR'
                    ? 'Todo listo. Entrega el pedido al cliente y márcalo como entregado.'
                    : 'Todo listo. Lleva los platos a la mesa y márcalos como entregados.'
                : status === 'ENTREGADO'
                  ? 'Pedido entregado. Falta cobrarlo para emitir la boleta y cerrarlo.'
                  : status === 'CERRADO'
                    ? 'Venta completa.'
                    : null}
          </p>
          {status === 'CERRADO' && <ReceiptLink orderId={orderId} />}
          {(status === 'CONFIRMADO' || status === 'PREPARANDO') && (
            <Link to="/cocina" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cobalt hover:underline">
              <ChefHat className="size-4" /> Ver cocina
            </Link>
          )}
        </>
      )}
    </div>
  )
}

function ReceiptLink({ orderId }: { orderId: number }) {
  const s = useSession()
  const { b, br } = useScope()
  const [state, setState] = useState<'idle' | 'loading' | 'none'>('idle')
  const nav = useNavigate()
  if (!s.can('FACTURAR')) return null
  async function open() {
    setState('loading')
    const bills = await api.get<{ id: number; orderId: number; status: string }[]>('/billing/bills', { businessId: b, branchId: br })
    const bill = bills.find((x) => x.orderId === orderId && x.status !== 'ANULADA')
    const receipts = await api.get<{ id: number; orderBillId: number | null; status: string }[]>('/billing/receipts', { businessId: b, branchId: br })
    const r = receipts.find((x) => bill && x.orderBillId === bill.id && x.status !== 'ANULADO')
    if (r) nav(`/comprobantes/${r.id}`)
    else setState('none')
  }
  return (
    <div className="mt-4">
      <Button variant="secondary" onClick={open} loading={state === 'loading'}>
        Ver boleta
      </Button>
      {state === 'none' && <p className="mt-2 text-sm text-ink-3">Este pedido no tiene comprobante emitido.</p>}
    </div>
  )
}

function DeliveryBox({ orderId, status, initialAddress }: { orderId: number; status: string; initialAddress: string }) {
  const { b, br } = useScope()
  const deliveries = useDeliveries()
  const zones = useZones()
  const d = deliveries.data?.find((x) => x.orderId === orderId)
  const [zone, setZone] = useState('')
  const [driver, setDriver] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState(initialAddress)
  const [ref, setRef] = useState('')
  const [payNow, setPayNow] = useState(false)
  const canCharge = useSession().can('COBRAR')
  const navigate = useNavigate()
  const create = useAction(
    () =>
      api.post('/deliveries', {
        businessId: b, branchId: br, orderId, deliveryZoneId: Number(zone), driverEmployeeId: null, driverName: driver.trim() || null,
        driverPhone: phone.trim() || null, address: address.trim(), deliveryFeeSnapshot: null, estimatedMinutes: zones.data?.find((z) => z.id === Number(zone))?.estimatedMinutes ?? 30,
        cashOnDeliveryAmount: null, dispatchedAt: null, deliveredAt: null, status: driver.trim() ? 'ASIGNADO' : 'PENDIENTE', addressReference: ref.trim() || null,
      }),
    { invalidate: [['deliveries'], ['order'], ['orders']], success: 'Envío programado', onSuccess: () => { if (payNow && canCharge) navigate('/caja/cobrar/' + orderId) } },
  )
  if (status === 'ABIERTO') return null
  return (
    <div className="mt-4 rounded-lg border border-line bg-surface p-5">
      <p className="mb-3 flex items-center gap-2 font-bold">
        <Bike className="size-4.5 text-cobalt" /> Envío
      </p>
      {d ? (
        <div className="text-sm">
          <p>
            {d.address} · <span className="font-semibold">{soles(d.deliveryFeeSnapshot)}</span>
          </p>
          <p className="mt-1 text-ink-3">{d.driverName ? `Repartidor: ${d.driverName}` : 'Sin repartidor asignado'}</p>
          <Link to="/delivery" className="mt-3 inline-block font-semibold text-cobalt hover:underline">
            Gestionar en Delivery
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-ink-2">Programa el envío antes de cobrar: la tarifa de la zona se suma al total.</p>
          <Field label="Zona">
            {(id) => (
              <Select id={id} value={zone} onChange={(e) => setZone(e.target.value)}>
                <option value="">Elige una zona</option>
                {(zones.data ?? []).filter((z) => z.active).map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} · {soles(z.fee)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {zones.data && !zones.data.length && <p className="text-sm text-aji-ink">No hay zonas. Créalas en Delivery.</p>}
          <Field label="Dirección">{(id) => <Input id={id} value={address} onChange={(e) => setAddress(e.target.value)} />}</Field>
          <Field label="Referencia">{(id) => <Input id={id} value={ref} onChange={(e) => setRef(e.target.value)} />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Repartidor">{(id) => <Input id={id} value={driver} onChange={(e) => setDriver(e.target.value)} />}</Field>
            <Field label="Teléfono del repartidor (opcional)" error={isValidPhone(phone) ? undefined : PHONE_ERROR}>{(id) => <Input id={id} value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
          </div>
          {canCharge && <Field label="Cobro">{id => <Select id={id} value={payNow ? 'ahora' : 'entrega'} onChange={e => setPayNow(e.target.value === 'ahora')}>
            <option value="entrega">Cobrar al entregar</option><option value="ahora">Cobrar ahora en caja</option>
          </Select>}</Field>}
          <Button className="w-full" disabled={!zone || !address.trim() || !isValidPhone(phone)} loading={create.isPending} onClick={() => create.mutate(undefined)}>
            Programar envío
          </Button>
        </div>
      )}
    </div>
  )
}

function CancelDialog({ open, sent, onClose, onConfirm, loading }: { open: boolean; sent: boolean; onClose: () => void; onConfirm: (r: string) => void; loading: boolean }) {
  const [reason, setReason] = useState('')
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Anular pedido"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Volver
          </Button>
          <Button variant="danger" loading={loading} disabled={!reason.trim()} onClick={() => onConfirm(reason.trim())}>
            Anular pedido
          </Button>
        </>
      }
    >
      {sent && (
        <p className="mb-4 rounded-md bg-chicha-bg px-3 py-2 text-sm text-chicha-ink">
          El pedido ya se envió a cocina. Los insumos de los platos que aún no se empezaron vuelven al inventario; lo ya preparado queda registrado como merma.
        </p>
      )}
      <Field label="Motivo" hint="Queda registrado en el pedido.">
        {(id) => <Textarea id={id} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />}
      </Field>
    </Dialog>
  )
}
