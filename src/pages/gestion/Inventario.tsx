import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PackagePlus, Pencil, Tags, Trash2 } from 'lucide-react'
import { api } from '../../lib/api'
import { useScope } from '../../lib/session'
import { useAction, useCategories } from '../../lib/queries'
import { stockIn } from '../../lib/setup'
import type { Ingredient, InventoryBalance, Supplier, Warehouse } from '../../lib/types'
import { Badge, Button, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Panel, Select, Spinner, Table } from '../../components/ui'
import { num, soles } from '../../lib/format'
import { localDate } from '../../lib/dates'
import { FilterBar, FilterSelect, matches, ResultCount, SearchInput } from '../../components/Filters'
import { CategoriesDialog } from '../../components/Categories'
import { DeleteButton } from '../../components/DeleteButton'

export default function Inventario() {
  const { b, br } = useScope()
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('KG')
  const [perishable, setPerishable] = useState(true)
  const [category, setCategory] = useState('')
  const cats = useCategories()
  const create = useAction(async () => {
    const id = category || (cats.data ?? []).find(c => c.type === 'INSUMO' && c.active)?.id || (await api.post<{id:number}>('/categories',{business:{id:b},name:'Insumos',type:'INSUMO',active:true})).id
    return api.post('/ingredients',{business:{id:b},category:{id},name:name.trim(),code:'I'+crypto.randomUUID().slice(0,8),baseUnit:unit,active:true,perishable})
  }, {invalidate:[['ingredients'],['categories']],success:'Insumo creado. Registra su ingreso para poder usarlo.',onSuccess:() => {setAdding(false);setName('')}})
  const [waste, setWaste] = useState(false)
  const [catsOpen, setCatsOpen] = useState(false)
  const [edit, setEdit] = useState<Ingredient | null>(null)
  const balances = useQuery({ queryKey: ['balances', b, br], queryFn: () => api.get<InventoryBalance[]>(`/inventory-balances/branch/${br}`, { businessId: b }) })
  const ingredients = useQuery({ queryKey: ['ingredients', b, 'all'], queryFn: () => api.get<Ingredient[]>('/ingredients', { businessId: b }) })
  const info = new Map((ingredients.data ?? []).map((i) => [i.id, i]))
  const isOff = (x: InventoryBalance) => info.get(x.ingredient.id)?.active === false
  // Un insumo recién creado todavía no tiene saldo: se muestra en cero para que no parezca perdido.
  const rows: InventoryBalance[] = balances.data
    ? [...balances.data, ...(ingredients.data ?? []).filter((i) => !balances.data.some((x) => x.ingredient.id === i.id))
        .map((i) => ({ id: -i.id, quantity: 0, averageCost: 0, minimumStock: 0, ingredient: i, warehouse: { id: 0, name: 'Sin ingresos aún' } }))]
    : []
  const duplicate = (ingredients.data ?? []).some((i) => i.name.trim().toLowerCase() === name.trim().toLowerCase())
  const all = rows.sort((x, y) => urgency(x) - urgency(y) || x.ingredient.name.localeCompare(y.ingredient.name, 'es'))
  const list = all.filter((x) => !isOff(x))
  const low = list.filter((x) => Number(x.quantity) <= Number(x.minimumStock))
  const maxQty = Math.max(1, ...list.map((x) => Number(x.quantity)))
  const value = all.reduce((t, x) => t + Number(x.quantity) * Number(x.averageCost), 0)
  const [q, setQ] = useState('')
  const [level, setLevel] = useState<'todos' | Level | 'off'>('todos')
  const shown = (level === 'off' ? all.filter(isOff) : list).filter(
    (x) => (level === 'todos' || level === 'off' || stockLevel(Number(x.quantity), Number(x.minimumStock), maxQty) === level) && matches(q, x.ingredient.name, x.ingredient.code, x.warehouse.name),
  )

  return (
    <>
      <PageHeader
        title="Inventario"
        description={`Existencias por almacén valorizadas a costo promedio: ${soles(value)}. Las ventas descuentan stock al enviar la comanda.`}
        actions={
          <>
            <Button variant="secondary" icon={<Tags className="size-4" />} onClick={() => setCatsOpen(true)}>Categorías</Button>
            <Button variant="secondary" onClick={() => setAdding(true)}>Nuevo insumo</Button>
            <Button variant="secondary" icon={<Trash2 className="size-4" />} onClick={() => setWaste(true)}>Registrar merma</Button>
            <Button icon={<PackagePlus className="size-4" />} onClick={() => setOpen(true)}>Registrar ingreso</Button>
          </>
        }
      />
      {low.length > 0 && (
        <div className="mb-5 rounded-lg border border-chicha/30 bg-chicha-bg px-4 py-3 text-sm text-chicha-ink">
          <b>{low.length} {low.length === 1 ? 'insumo' : 'insumos'}</b> en o bajo el stock mínimo: {low.slice(0, 5).map((x) => x.ingredient.name).join(', ')}
          {low.length > 5 ? '…' : ''}
        </div>
      )}
      {all.length > 0 && (
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Buscar insumo (pescado, limón, Inca Kola…)" />
          <FilterSelect label="Nivel de stock" value={level} onChange={setLevel} options={[
            { value: 'todos', label: 'Todos los niveles' },
            { value: 'red', label: 'Bajo el mínimo o agotado' },
            { value: 'yellow', label: 'Por reponer' },
            { value: 'green', label: 'Suficiente' },
            { value: 'off', label: 'Desactivados' },
          ]} />
          <ResultCount shown={shown.length} total={level === 'off' ? all.length - list.length : list.length} noun="insumos" />
        </FilterBar>
      )}
      <Panel bodyClass="p-0">
        {balances.isLoading ? (
          <Spinner />
        ) : balances.isError ? (
          <div className="p-5">
            <ErrorNote error={balances.error} />
          </div>
        ) : !all.length ? (
          <Empty title="Sin insumos">Crea tus insumos y registra su ingreso para que los platos se puedan vender.</Empty>
        ) : !shown.length ? (
          <Empty title="Ningún insumo coincide">Prueba con otro nombre o nivel de stock.</Empty>
        ) : (
          <Table head={['Insumo', 'Almacén', 'Cantidad', 'Mínimo', 'Costo prom.', 'Suficiencia']}>
            {shown.map((x) => {
              const q = Number(x.quantity)
              return (
                <tr key={x.id}>
                  <td>
                    <p className="font-semibold">{x.ingredient.name} {isOff(x) && <Badge className="ml-1">Desactivado</Badge>}</p>
                    <Button size="sm" variant="secondary" className="mt-1.5" icon={<Pencil className="size-3.5" />} aria-label={`Editar ${x.ingredient.name}`} onClick={() => setEdit(info.get(x.ingredient.id) ?? null)}>Editar</Button>
                  </td>
                  <td className="text-ink-2">{x.warehouse.name}</td>
                  <td className="num font-semibold">
                    {num(q)} {unitLabel(x.ingredient.baseUnit)}
                  </td>
                  <td className="num text-ink-2">{x.id > 0 ? <MinimumCell key={x.minimumStock} x={x} /> : '—'}</td>
                  <td className="num">{soles(x.averageCost)}</td>
                  <td className="w-[280px]">
                    <StockBar qty={q} min={Number(x.minimumStock)} reference={maxQty} />
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Panel>
      <Dialog open={adding} title="Nuevo insumo" onClose={() => setAdding(false)}><div className="space-y-4">
        <Field label="Nombre" error={duplicate ? 'Ya tienes un insumo con ese nombre.' : undefined}>{id => <Input id={id} maxLength={150} value={name} onChange={e => setName(e.target.value)}/>}</Field>
        <Field label="Unidad base">{id => <Select id={id} value={unit} onChange={e => setUnit(e.target.value)}>{['KG','L','UND'].map(u => <option key={u}>{u}</option>)}</Select>}</Field>
        <Field label="Categoría">{id => <Select id={id} value={category} onChange={e => setCategory(e.target.value)}><option value="">Predeterminada</option>{cats.data?.filter(c => c.type === 'INSUMO' && c.active).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <label className="flex gap-2"><input type="checkbox" checked={perishable} onChange={e => setPerishable(e.target.checked)}/>Perecible</label>
        <Button disabled={!name.trim() || duplicate || cats.isLoading} loading={create.isPending} onClick={() => create.mutate(undefined)}>Crear insumo</Button>
      </div></Dialog>
      <StockDialog open={open} onClose={() => setOpen(false)} />
      <WasteDialog open={waste} onClose={() => setWaste(false)} balances={all} />
      <CategoriesDialog type="INSUMO" open={catsOpen} onClose={() => setCatsOpen(false)} />
      {edit && <EditIngredient key={edit.id} x={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

const refreshSupplies = [['ingredients'], ['balances'], ['menu'], ['recipe']]

function EditIngredient({ x, onClose }: { x: Ingredient; onClose: () => void }) {
  const { b } = useScope()
  const cats = useCategories()
  const [f, setF] = useState({ name: x.name, baseUnit: x.baseUnit, categoryId: x.category?.id ?? 0, perishable: x.perishable, active: x.active })
  const save = useAction(
    () => api.put(`/ingredients/${x.id}`, { name: f.name.trim(), baseUnit: f.baseUnit, perishable: f.perishable, active: f.active, ...(f.categoryId ? { category: { id: f.categoryId } } : {}) }, { businessId: b }),
    { invalidate: refreshSupplies, success: 'Insumo actualizado', onSuccess: onClose },
  )
  return (
    <Dialog
      open
      onClose={onClose}
      title="Editar insumo"
      width="max-w-xl"
      footer={
        <>
          <span className="mr-auto">
            <DeleteButton what={x.name} run={() => api.del(`/ingredients/${x.id}`, { businessId: b })} invalidate={refreshSupplies} onDone={onClose} />
          </span>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={!f.name.trim()} loading={save.isPending} onClick={() => save.mutate(undefined)}>Guardar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">{(id) => <Input id={id} maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <Field label="Unidad base" hint="No cambia si ya tiene ingresos o recetas.">
          {(id) => <Select id={id} value={f.baseUnit} onChange={(e) => setF({ ...f, baseUnit: e.target.value })}>{['KG', 'L', 'UND'].map((u) => <option key={u}>{u}</option>)}</Select>}
        </Field>
        <Field label="Categoría">
          {(id) => (
            <Select id={id} value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: Number(e.target.value) })}>
              {!x.category && <option value={0}>Sin categoría</option>}
              {cats.data?.filter((c) => c.type === 'INSUMO' && (c.active || c.id === x.category?.id)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          )}
        </Field>
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={f.perishable} onChange={(e) => setF({ ...f, perishable: e.target.checked })} />Perecible</label>
        <label className="flex items-center gap-2"><input type="checkbox" className="size-4" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />Activo: se puede usar</label>
      </div>
    </Dialog>
  )
}

/** Stock mínimo editable: desde ese nivel se avisa que hay que reponer. */
function MinimumCell({ x }: { x: InventoryBalance }) {
  const { b } = useScope()
  const [v, setV] = useState(String(Number(x.minimumStock)))
  const save = useAction(() => api.put(`/inventory-balances/${x.id}/minimum`, undefined, { businessId: b, value: v }), { invalidate: [['balances']], success: 'Mínimo actualizado' })
  const dirty = v !== '' && Number(v) >= 0 && Number(v) !== Number(x.minimumStock)
  return (
    <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (dirty) save.mutate(undefined) }}>
      <Input type="number" min={0} step="any" value={v} onChange={(e) => setV(e.target.value)} className="num h-9 w-20 px-2" aria-label={`Mínimo de ${x.ingredient.name}`} />
      {dirty && <Button size="sm" type="submit" loading={save.isPending}>Guardar</Button>}
    </form>
  )
}

/**
 * Barra de suficiencia: el ancho es el stock frente al nivel cómodo (3 × mínimo, o el mayor stock si no hay mínimo)
 * y el color pasa de rojo (agotado o bajo el mínimo) a amarillo (hasta 2 × mínimo) y verde (suficiente).
 */
type Level = 'red' | 'yellow' | 'green'

/** Lo agotado y lo más cercano a su mínimo va primero. */
function urgency(x: InventoryBalance) {
  const qty = Number(x.quantity)
  const min = Number(x.minimumStock)
  return qty <= 0 ? 0 : min > 0 ? qty / min : Number.MAX_SAFE_INTEGER
}

function unitLabel(unit?: string) {
  return unit === 'UND' || unit === 'UNIT' ? 'u.' : unit === 'KG' ? 'kg' : unit === 'L' ? 'L' : (unit ?? '').toLowerCase()
}

function stockLevel(qty: number, min: number, reference: number): Level {
  const target = min > 0 ? min * 3 : reference
  const pct = Math.max(0, Math.min(1, qty / target))
  return qty <= 0 || (min > 0 && qty <= min) ? 'red' : min > 0 ? (qty <= min * 2 ? 'yellow' : 'green') : pct < 0.2 ? 'red' : pct < 0.45 ? 'yellow' : 'green'
}

function StockBar({ qty, min, reference }: { qty: number; min: number; reference: number }) {
  const target = min > 0 ? min * 3 : reference
  const pct = Math.max(0, Math.min(1, qty / target))
  const level = stockLevel(qty, min, reference)
  const color = { red: 'bg-chicha', yellow: 'bg-[#f5b800]', green: 'bg-[#22b45a]' }[level]
  const label = { red: qty <= 0 ? 'Agotado' : 'Bajo el mínimo', yellow: 'Por reponer', green: 'Suficiente' }[level]
  const ink = { red: 'text-chicha-ink', yellow: 'text-[#7a5600]', green: 'text-[#13703a]' }[level]
  return (
    <div className="flex w-full max-w-[280px] items-center gap-3" title={`${Math.round(pct * 100)}% del nivel cómodo`}>
      <div className="h-2.5 min-w-[110px] flex-1 overflow-hidden rounded-full bg-line-2" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)} aria-label={label}>
        <div className={`h-full origin-left rounded-full transition-[transform,background-color] duration-300 ${color}`} style={{ transform: `scaleX(${Math.max(pct, qty > 0 ? 0.04 : 0)})` }} />
      </div>
      <span className={`w-[92px] shrink-0 text-left text-xs font-bold ${ink}`}>{label}</span>
    </div>
  )
}

function StockDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { b, br } = useScope()
  const ingredients = useQuery({ queryKey: ['ingredients', b], queryFn: () => api.get<Ingredient[]>('/ingredients/active', { businessId: b }), enabled: open })
  const warehouses = useQuery({ queryKey: ['warehouses', b, br], queryFn: () => api.get<Warehouse[]>(`/warehouses/branch/${br}`, { businessId: b }), enabled: open })
  const suppliers = useQuery({ queryKey: ['suppliers', b], queryFn: () => api.get<Supplier[]>('/suppliers', { businessId: b }), enabled: open })
  const [ing, setIng] = useState('')
  const [wh, setWh] = useState('')
  const [sup, setSup] = useState('')
  const [docType, setDocType] = useState<'BOLETA' | 'FACTURA' | 'OTRO'>('BOLETA')
  const [series, setSeries] = useState('')
  const [number, setNumber] = useState('')
  const [qty, setQty] = useState('')
  const [cost, setCost] = useState('')
  const [due, setDue] = useState('')
  const whId = wh || String(warehouses.data?.find((w) => w.active)?.id ?? '')
  const activeSuppliers = (suppliers.data ?? []).filter((x) => x.active)
  const supId = sup || String(activeSuppliers[0]?.id ?? '')
  const ingredient = ingredients.data?.find((i) => String(i.id) === ing)
  const needsDue = !!ingredient?.perishable
  const today = localDate()
  const badDue = due !== '' && due < today
  // Número estable por intento: si se corta la red y se reintenta, el servidor reconoce el mismo ingreso.
  const attempt = useRef<string>(String(Date.now()).slice(-8))
  const act = useAction(
    () =>
      stockIn(b, br, Number(whId), [{ ingredientId: Number(ing), qty: Number(qty), unitCost: Number(cost), dueOn: due || null }], 'Ingreso registrado desde Inventario', {
        supplierId: supId ? Number(supId) : null, type: docType, series, number: number || attempt.current,
      }),
    {
      invalidate: [['balances']],
      success: 'Ingreso registrado: subió el stock y se creó el lote',
      onSuccess: () => {
        attempt.current = String(Date.now()).slice(-8)
        setQty('')
        setCost('')
        setDue('')
        setNumber('')
        onClose()
      },
    },
  )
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
          <Button
            onClick={() => act.mutate(undefined)}
            loading={act.isPending}
            disabled={!ing || !whId || !(Number(qty) > 0) || cost === '' || Number(cost) < 0 || (needsDue && !due) || badDue}
          >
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
        <Field label="Proveedor">
          {(id) => (
            <Select id={id} value={supId} onChange={(e) => setSup(e.target.value)}>
              {!activeSuppliers.length && <option value="">Proveedor general</option>}
              {activeSuppliers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Almacén">
          {(id) => (
            <Select id={id} value={whId} disabled={warehouses.isSuccess && !whId} onChange={(e) => setWh(e.target.value)}>
              {warehouses.isSuccess && !whId && <option value="">Falta: usa «Preparar este local» en Mi negocio</option>}
              {(warehouses.data ?? []).filter((w) => w.active).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Comprobante del proveedor">
          {(id) => (
            <Select id={id} value={docType} onChange={(e) => setDocType(e.target.value as typeof docType)}>
              <option value="BOLETA">Boleta</option>
              <option value="FACTURA">Factura</option>
              <option value="OTRO">Sin comprobante (mercado)</option>
            </Select>
          )}
        </Field>
        <div className="grid grid-cols-[90px_1fr] gap-2">
          <Field label="Serie">{(id) => <Input id={id} value={series} maxLength={4} placeholder="B001" onChange={(e) => setSeries(e.target.value.toUpperCase())} />}</Field>
          <Field label="Número">{(id) => <Input id={id} value={number} maxLength={8} inputMode="numeric" placeholder="1234" onChange={(e) => setNumber(e.target.value.replace(/\D/g, ''))} />}</Field>
        </div>
        <Field label={`Cantidad${ingredient ? ` (${ingredient.baseUnit})` : ''}`}>{(id) => <Input id={id} type="number" min={0} step="0.001" value={qty} onChange={(e) => setQty(e.target.value)} />}</Field>
        <Field label="Costo unitario (S/)">{(id) => <Input id={id} type="number" min={0} step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />}</Field>
        <Field label={needsDue ? 'Vence el' : 'Vence el (opcional)'} hint={badDue ? 'La fecha ya pasó.' : needsDue ? 'Es perecible: con la fecha se usa primero lo que vence antes.' : undefined}>
          {(id) => <Input id={id} type="date" min={today} value={due} onChange={(e) => setDue(e.target.value)} />}
        </Field>
      </div>
      <p className="mt-4 text-sm text-ink-3">Se registra como compra confirmada: sube el saldo, crea el lote con su vencimiento y recalcula el costo promedio.</p>
    </Dialog>
  )
}

function WasteDialog({ open, onClose, balances }: { open: boolean; onClose: () => void; balances: InventoryBalance[] }) {
  const { b, br } = useScope()
  const [ing, setIng] = useState('')
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState('Malogrado')
  const [detail, setDetail] = useState('')
  const options = balances
    .filter((x) => Number(x.quantity) > 0)
    .reduce<{ id: number; name: string; unit?: string; qty: number }[]>((acc, x) => {
      const found = acc.find((a) => a.id === x.ingredient.id)
      if (found) found.qty += Number(x.quantity)
      else acc.push({ id: x.ingredient.id, name: x.ingredient.name, unit: x.ingredient.baseUnit, qty: Number(x.quantity) })
      return acc
    }, [])
    .sort((x, y) => x.name.localeCompare(y.name, 'es'))
  const chosen = options.find((o) => String(o.id) === ing)
  const tooMuch = !!chosen && Number(qty) > chosen.qty
  const act = useAction(
    () =>
      api.post<{ ingredientName: string; cost: number }>('/inventory-waste', {
        businessId: b, branchId: br, ingredientId: Number(ing), quantity: Number(qty), reason: [reason, detail.trim()].filter(Boolean).join(': '),
      }),
    {
      invalidate: [['balances']],
      success: 'Merma registrada en el kardex',
      onSuccess: () => {
        setQty('')
        setDetail('')
        onClose()
      },
    },
  )
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Registrar merma"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="danger" onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!ing || !(Number(qty) > 0) || tooMuch}>
            Registrar merma
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Insumo" className="sm:col-span-2">
          {(id) => (
            <Select id={id} value={ing} onChange={(e) => setIng(e.target.value)}>
              <option value="">Elige un insumo con stock</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} · hay {num(o.qty)} {o.unit ?? ''}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={`Cantidad perdida${chosen?.unit ? ` (${chosen.unit})` : ''}`} hint={tooMuch ? 'Es más de lo que hay en stock.' : undefined}>
          {(id) => <Input id={id} type="number" min={0} step="0.001" value={qty} onChange={(e) => setQty(e.target.value)} />}
        </Field>
        <Field label="Motivo">
          {(id) => (
            <Select id={id} value={reason} onChange={(e) => setReason(e.target.value)}>
              <option>Malogrado</option>
              <option>Vencido</option>
              <option>Cadena de frío rota</option>
              <option>Caída o derrame</option>
              <option>Error de preparación</option>
              <option>Otro</option>
            </Select>
          )}
        </Field>
        <Field label="Detalle (opcional)" className="sm:col-span-2">
          {(id) => <Input id={id} value={detail} maxLength={120} placeholder="Ej. lote del lunes con mal olor" onChange={(e) => setDetail(e.target.value)} />}
        </Field>
      </div>
      <p className="mt-4 text-sm text-ink-3">Se descuenta primero del lote más antiguo y queda registrada en el kardex con su costo.</p>
    </Dialog>
  )
}
