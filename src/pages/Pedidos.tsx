import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Waves } from 'lucide-react'
import { useOrders, useTables } from '../lib/queries'
import { useSession } from '../lib/session'
import type { Order } from '../lib/types'
import { Badge, Button, Empty, ErrorNote, orderTone, OrderTag, PageHeader, Panel, Segmented, Spinner, Table } from '../components/ui'
import { channelLabel, orderStatusLabel, soles } from '../lib/format'
import NewOrder from '../components/NewOrder'
import { DateFilter, FilterBar, FilterSelect, formatDateTime, inRange, matches, Pager, ResultCount, SearchInput, useDateRange, usePaged } from '../components/Filters'
import type { SalesChannel } from '../lib/types'

type Filter = 'curso' | 'cobrar' | 'cerrados' | 'todos'
const GROUPS: Record<Filter, Order['status'][] | null> = {
  curso: ['SOLICITADO', 'ABIERTO', 'CONFIRMADO', 'PREPARANDO', 'LISTO'],
  cobrar: ['ENTREGADO'],
  cerrados: ['CERRADO', 'ANULADO', 'RECHAZADO', 'FUSIONADO'],
  todos: null,
}

export default function Pedidos() {
  const s = useSession()
  const nav = useNavigate()
  const orders = useOrders({ live: true })
  const tables = useTables()
  const [filter, setFilter] = useState<Filter>('curso')
  const [newOpen, setNewOpen] = useState(false)
  const [q, setQ] = useState('')
  const [channel, setChannel] = useState<'todos' | SalesChannel>('todos')
  const [range, setRange] = useDateRange('hoy')
  const hasDates = (orders.data ?? []).some((o) => o.recordDate)
  // Los pedidos en curso y por cobrar se ven siempre; el periodo aplica a cerrados y a "todos".
  const useRange = hasDates && (filter === 'cerrados' || filter === 'todos')

  const list = useMemo(() => {
    const g = GROUPS[filter]
    const tableOf = (id: number | null) => tables.data?.find((t) => t.id === id)?.number
    return [...(orders.data ?? [])]
      .filter((o) => !g || g.includes(o.status))
      .filter((o) => channel === 'todos' || o.salesChannel === channel)
      .filter((o) => !useRange || inRange(o.recordDate, range))
      .filter((o) => matches(q, o.number, Number.parseInt(o.number, 10), o.salesChannel === 'MESA' ? `mesa ${tableOf(o.tableId) ?? ''}` : channelLabel[o.salesChannel], o.contactName, o.contactPhone, o.notes, Number(o.total).toFixed(2)))
      .sort((a, b) => b.id - a.id)
  }, [orders.data, filter, channel, useRange, range, q, tables.data])
  const paged = usePaged(list, 50, `${filter}|${q}|${channel}|${JSON.stringify(range)}`)

  const count = (f: Filter) => (orders.data ?? []).filter((o) => !GROUPS[f] || GROUPS[f]!.includes(o.status)).length
  const tableNo = (id: number | null) => tables.data?.find((t) => t.id === id)?.number

  return (
    <>
      <PageHeader
        title="Pedidos"
        description="Todos los pedidos del local. Se actualiza solo cada pocos segundos."
        actions={
          s.can('PEDIDOS') && (
            <Button icon={<Plus className="size-4" />} onClick={() => setNewOpen(true)}>
              Pedido para llevar o delivery
            </Button>
          )
        }
      />
      <Segmented
        className="mb-4"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'curso', label: `En curso · ${count('curso')}` },
          { value: 'cobrar', label: `Por cobrar · ${count('cobrar')}` },
          { value: 'cerrados', label: 'Cerrados' },
          { value: 'todos', label: 'Todos' },
        ]}
      />
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="N.° de pedido, mesa, cliente o monto" />
        <FilterSelect label="Canal" value={channel} onChange={setChannel} options={[
          { value: 'todos', label: 'Todos los canales' },
          { value: 'MESA', label: 'Mesa' },
          { value: 'LLEVAR', label: 'Para llevar' },
          { value: 'DELIVERY', label: 'Delivery' },
        ]} />
        {useRange && <DateFilter value={range} onChange={setRange} />}
        <ResultCount shown={list.length} total={(orders.data ?? []).length} noun="pedidos" />
      </FilterBar>
      <Panel bodyClass="p-0">
        {orders.isLoading ? (
          <Spinner />
        ) : orders.isError ? (
          <div className="p-5">
            <ErrorNote error={orders.error} />
          </div>
        ) : !list.length ? (
          <Empty icon={<Waves className="size-5" />} title={q || channel !== 'todos' ? 'Ningún pedido coincide' : 'No hay pedidos en esta vista'}>
            {q || channel !== 'todos' ? 'Prueba con otro número, mesa o canal.' : 'Mar tranquilo por ahora. Los pedidos de mesa se abren desde el Salón.'}
          </Empty>
        ) : (
          <>
          <Table head={hasDates ? ['Pedido', 'Hora', 'Canal', 'Estado', 'Total', ''] : ['Pedido', 'Canal', 'Estado', 'Total', '']}>
            {paged.slice.map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-cobalt-50/60" onClick={() => nav(`/pedidos/${o.id}`)}>
                <td>
                  <OrderTag number={o.number} size="sm" tone={o.status === 'LISTO' ? 'limon' : o.status === 'ENTREGADO' ? 'aji' : 'cobalt'} />
                </td>
                {hasDates && <td className="num whitespace-nowrap text-ink-2">{formatDateTime(o.recordDate)}</td>}
                <td className="text-ink-2">
                  {o.salesChannel === 'MESA' ? `Mesa ${tableNo(o.tableId) ?? '—'}` : channelLabel[o.salesChannel]}
                  {o.contactName && <span className="block max-w-[220px] truncate text-xs text-ink-3">{o.contactName}</span>}
                </td>
                <td>
                  <Badge tone={orderTone[o.status]} dot>
                    {orderStatusLabel[o.status]}
                  </Badge>
                </td>
                <td className="num font-semibold">{soles(o.total)}</td>
                <td className="text-right">
                  {o.status === 'ENTREGADO' && s.can('COBRAR') ? (
                    <Button
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        nav(`/caja/cobrar/${o.id}`)
                      }}
                    >
                      Cobrar
                    </Button>
                  ) : (
                    <span className="text-sm font-semibold text-cobalt">Abrir</span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
          <Pager {...paged} />
          </>
        )}
      </Panel>
      <NewOrder open={newOpen} channel="LLEVAR" onClose={() => setNewOpen(false)} />
    </>
  )
}
