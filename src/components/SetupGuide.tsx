import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { Check } from 'lucide-react'
import { api } from '../lib/api'
import { useAreas, useMenu, useOrders, useRegisters, useSeries, useShifts } from '../lib/queries'
import { useScope } from '../lib/session'
import type { InventoryBalance, UserRole } from '../lib/types'
import { Button, cx, Panel } from './ui'

/** Primeros pasos de un local nuevo. Desaparece cuando ya puede vender y tiene su primer pedido. */
export default function SetupGuide() {
  const { b, br } = useScope()
  const nav = useNavigate()
  const orders = useOrders()
  const fresh = orders.isSuccess && orders.data.length === 0
  const areas = useAreas()
  const registers = useRegisters()
  const series = useSeries()
  const menu = useMenu()
  const shifts = useShifts()
  const balances = useQuery({ queryKey: ['balances', b, br], queryFn: () => api.get<InventoryBalance[]>(`/inventory-balances/branch/${br}`, { businessId: b }), enabled: fresh })
  const team = useQuery({ queryKey: ['user-roles', b, br], queryFn: () => api.get<UserRole[]>(`/businesses/${b}/branches/${br}/user-roles`), enabled: fresh })

  if (!fresh || [areas, registers, series, menu, shifts, balances, team].some((q) => q.isLoading)) return null

  const steps = [
    { title: 'Prepara el local', hint: 'Mesas, áreas de cocina, caja, cuentas y series de comprobantes.', to: '/gestion/empresas?preparar=1', done: !!areas.data?.length && !!registers.data?.length && !!series.data?.length },
    { title: 'Arma tu carta', hint: 'Carga la carta base o crea tus platos. Cada plato usa insumos del inventario.', to: '/gestion/carta', done: !!menu.data?.length },
    { title: 'Registra tu stock', hint: 'Sin stock de sus insumos, un plato no se puede enviar a cocina.', to: '/gestion/inventario', done: !!balances.data?.some((x) => Number(x.quantity) > 0) },
    { title: 'Agrega a tu equipo', hint: 'Cuentas para mozos, cajeros y cocina. Opcional si atiendes solo.', to: '/gestion/personal', done: !!team.data?.some((x) => x.active) },
    { title: 'Abre el turno de caja', hint: 'Hace falta para cobrar en efectivo.', to: '/caja', done: !!shifts.data?.some((x) => x.status === 'ABIERTO') },
    { title: 'Toma tu primer pedido', hint: 'Elige una mesa libre, o abre uno para llevar o delivery.', to: '/salon', done: false },
  ]
  const next = steps.findIndex((x) => !x.done)

  return (
    <Panel title="Primeros pasos" className="mb-8" bodyClass="p-0">
      <ol className="divide-y divide-line-2">
        {steps.map((x, i) => (
          <li key={x.title} className="flex flex-wrap items-center gap-3 px-5 py-3">
            <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold', x.done ? 'bg-limon text-abyss' : i === next ? 'bg-cobalt text-white' : 'bg-line-2 text-ink-2')}>
              {x.done ? <Check className="size-4" aria-label="Hecho" /> : i + 1}
            </span>
            <span className="min-w-0 flex-1 basis-48">
              <span className={cx('block font-semibold', x.done && 'text-ink-3')}>{x.title}</span>
              {!x.done && <span className="block text-sm text-ink-3">{x.hint}</span>}
            </span>
            {!x.done && (
              <Button size="sm" variant={i === next ? 'primary' : 'secondary'} onClick={() => nav(x.to)}>
                Ir
              </Button>
            )}
          </li>
        ))}
      </ol>
    </Panel>
  )
}
