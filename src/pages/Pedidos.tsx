import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Waves } from 'lucide-react'
import { useOrders, useTables } from '../lib/queries'
import { useSession } from '../lib/session'
import type { Order } from '../lib/types'
import { Badge, Button, Empty, ErrorNote, orderTone, OrderTag, PageHeader, Panel, Segmented, Spinner, Table } from '../components/ui'
import { channelLabel, orderStatusLabel, soles } from '../lib/format'
import NewOrder from '../components/NewOrder'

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

  const list = useMemo(() => {
    const g = GROUPS[filter]
    return [...(orders.data ?? [])].filter((o) => !g || g.includes(o.status)).sort((a, b) => b.id - a.id)
  }, [orders.data, filter])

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
      <Panel bodyClass="p-0">
        {orders.isLoading ? (
          <Spinner />
        ) : orders.isError ? (
          <div className="p-5">
            <ErrorNote error={orders.error} />
          </div>
        ) : !list.length ? (
          <Empty icon={<Waves className="size-5" />} title="No hay pedidos en esta vista">Mar tranquilo por ahora. Los pedidos de mesa se abren desde el Salón.</Empty>
        ) : (
          <Table head={['Pedido', 'Canal', 'Estado', 'Total', '']}>
            {list.map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-cobalt-50/60" onClick={() => nav(`/pedidos/${o.id}`)}>
                <td>
                  <OrderTag number={o.number} size="sm" tone={o.status === 'LISTO' ? 'limon' : o.status === 'ENTREGADO' ? 'aji' : 'cobalt'} />
                </td>
                <td className="text-ink-2">
                  {o.salesChannel === 'MESA' ? `Mesa ${tableNo(o.tableId) ?? '—'}` : channelLabel[o.salesChannel]}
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
        )}
      </Panel>
      <NewOrder open={newOpen} channel="LLEVAR" onClose={() => setNewOpen(false)} />
    </>
  )
}
