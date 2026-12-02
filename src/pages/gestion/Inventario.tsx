import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PackagePlus } from 'lucide-react'
import { api } from '../../lib/api'
import { useScope } from '../../lib/session'
import { useAction } from '../../lib/queries'
import { stockIn } from '../../lib/setup'
import type { Ingredient, InventoryBalance, Warehouse } from '../../lib/types'
import { Badge, Button, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Panel, Select, Spinner, Table } from '../../components/ui'
import { num, soles } from '../../lib/format'

export default function Inventario() {
  const { b, br } = useScope()
  const [open, setOpen] = useState(false)
  const balances = useQuery({ queryKey: ['balances', b, br], queryFn: () => api.get<InventoryBalance[]>(`/inventory-balances/branch/${br}`, { businessId: b }) })
  const list = [...(balances.data ?? [])].sort((x, y) => Number(x.quantity) - Number(y.quantity))
  const low = list.filter((x) => Number(x.quantity) <= Number(x.minimumStock))
  const value = list.reduce((t, x) => t + Number(x.quantity) * Number(x.averageCost), 0)

  return (
    <>
      <PageHeader
        title="Inventario"
        description={`Existencias por almacén valorizadas a costo promedio: ${soles(value)}. Las ventas descuentan stock al enviar la comanda.`}
        actions={<Button icon={<PackagePlus className="size-4" />} onClick={() => setOpen(true)}>Registrar ingreso</Button>}
      />
      {low.length > 0 && (
        <div className="mb-5 rounded-lg border border-chicha/30 bg-chicha-bg px-4 py-3 text-sm text-chicha-ink">
          <b>{low.length} insumos</b> en o bajo el stock mínimo: {low.slice(0, 5).map((x) => x.ingredient.name).join(', ')}
          {low.length > 5 ? '…' : ''}
        </div>
      )}
      <Panel bodyClass="p-0">
        {balances.isLoading ? (
          <Spinner />
        ) : balances.isError ? (
          <div className="p-5">
            <ErrorNote error={balances.error} />
          </div>
        ) : !list.length ? (
          <Empty title="Sin existencias registradas">Registra un ingreso para que los platos con receta se puedan vender.</Empty>
        ) : (
          <Table head={['Insumo', 'Almacén', 'Cantidad', 'Mínimo', 'Costo prom.', 'Estado']}>
            {list.map((x) => {
              const q = Number(x.quantity)
              const state = q <= 0 ? 'chicha' : q <= Number(x.minimumStock) ? 'aji' : 'limon'
              return (
                <tr key={x.id}>
                  <td className="font-semibold">{x.ingredient.name}</td>
                  <td className="text-ink-2">{x.warehouse.name}</td>
                  <td className="num font-semibold">
                    {num(q)} {x.ingredient.baseUnit === 'UNIT' ? 'u.' : x.ingredient.baseUnit?.toLowerCase()}
                  </td>
                  <td className="num text-ink-2">{num(x.minimumStock)}</td>
                  <td className="num">{soles(x.averageCost)}</td>
                  <td>
                    <Badge tone={state}>{state === 'chicha' ? 'Agotado' : state === 'aji' ? 'Bajo' : 'Suficiente'}</Badge>
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Panel>
      <StockDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}

function StockDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { b, br } = useScope()
  const ingredients = useQuery({ queryKey: ['ingredients', b], queryFn: () => api.get<Ingredient[]>('/ingredients/active', { businessId: b }), enabled: open })
  const warehouses = useQuery({ queryKey: ['warehouses', b, br], queryFn: () => api.get<Warehouse[]>(`/warehouses/branch/${br}`, { businessId: b }), enabled: open })
  const [ing, setIng] = useState('')
  const [wh, setWh] = useState('')
  const [qty, setQty] = useState('')
  const [cost, setCost] = useState('')
  const whId = wh || String(warehouses.data?.find((w) => w.active)?.id ?? '')
  const act = useAction(() => stockIn(b, br, Number(whId), [{ ingredientId: Number(ing), qty: Number(qty), unitCost: Number(cost) }], 'Ingreso registrado desde Inventario'), {
    invalidate: [['balances']],
    success: 'Ingreso registrado como compra confirmada',
    onSuccess: () => {
      setQty('')
      setCost('')
      onClose()
    },
  })
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Registrar ingreso de insumos"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!ing || !whId || !(Number(qty) > 0) || cost === ''}>
            Registrar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Insumo" className="sm:col-span-2">
          {(id) => (
            <Select id={id} value={ing} onChange={(e) => setIng(e.target.value)}>
              <option value="">Elige un insumo</option>
              {(ingredients.data ?? []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.baseUnit})
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Almacén" className="sm:col-span-2">
          {(id) => (
            <Select id={id} value={whId} onChange={(e) => setWh(e.target.value)}>
              {(warehouses.data ?? []).filter((w) => w.active).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Cantidad">{(id) => <Input id={id} type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} />}</Field>
        <Field label="Costo unitario (S/)">{(id) => <Input id={id} type="number" min={0} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />}</Field>
      </div>
      <p className="mt-4 text-sm text-ink-3">Se registra como compra confirmada al proveedor activo del negocio; así el sistema actualiza saldo, lote y costo promedio.</p>
    </Dialog>
  )
}
