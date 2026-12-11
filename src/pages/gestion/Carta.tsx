import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, Fish, Plus, Sparkles, X } from 'lucide-react'
import { categoryIcon } from '../../components/Sea'
import { api } from '../../lib/api'
import { useScope } from '../../lib/session'
import { useAction, useAreas, useCategories, useMenu } from '../../lib/queries'
import { loadSampleMenu } from '../../lib/setup'
import type { Branch, BranchProduct, Ingredient, SalesChannel } from '../../lib/types'
import { Badge, Button, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Panel, Select, Spinner, Table, Textarea } from '../../components/ui'
import { soles } from '../../lib/format'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { FilterBar, FilterSelect, matches, Pager, ResultCount, SearchInput, usePaged } from '../../components/Filters'

const CHANNELS: SalesChannel[] = ['MESA', 'LLEVAR', 'DELIVERY']

export default function Carta() {
  const menu = useMenu()
  const [edit, setEdit] = useState<BranchProduct['product'] | null>(null)
  const { b, br } = useScope()
  const branches = useQuery({ queryKey: ['my-branches', b], queryFn: () => api.get<Branch[]>('/branches', { businessId: b }) })
  const others = (branches.data ?? []).filter((x) => x.active && x.id !== br)
  const [copyOpen, setCopyOpen] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [seedOpen, setSeedOpen] = useState(false)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('todas')
  const [avail, setAvail] = useState<'todos' | 'si' | 'no'>('todos')

  const rows = useMemo(() => {
    const m = new Map<number, { product: BranchProduct['product']; area: string; byChannel: Partial<Record<SalesChannel, BranchProduct>> }>()
    for (const bp of menu.data ?? []) {
      const r = m.get(bp.product.id) ?? { product: bp.product, area: bp.preparationArea?.name ?? '—', byChannel: {} }
      r.byChannel[bp.salesChannel] = bp
      m.set(bp.product.id, r)
    }
    return [...m.values()].sort((a, b) => (a.product.category?.name ?? '').localeCompare(b.product.category?.name ?? '', 'es') || a.product.name.localeCompare(b.product.name, 'es'))
  }, [menu.data])
  const catNames = useMemo(() => [...new Set(rows.map((r) => r.product.category?.name ?? 'Sin categoría'))], [rows])
  const shown = useMemo(
    () =>
      rows.filter((r) => {
        if (cat !== 'todas' && (r.product.category?.name ?? 'Sin categoría') !== cat) return false
        const blocked = Object.values(r.byChannel).every((bp) => bp?.blocked)
        if (avail === 'si' && blocked) return false
        if (avail === 'no' && !blocked) return false
        return matches(q, r.product.name, r.product.category?.name, r.area, r.product.code)
      }),
    [rows, q, cat, avail],
  )
  const paged = usePaged(shown, 60, `${q}|${cat}|${avail}`)

  return (
    <>
      <PageHeader
        title="Carta y precios"
        description="Cada plato tiene precio por canal y el área de cocina que lo prepara. Cambia un precio y presiona Enter."
        actions={
          <>
            {others.length > 0 && (
              <Button variant="secondary" icon={<Copy className="size-4" />} onClick={() => setCopyOpen(true)}>
                Traer de otro local
              </Button>
            )}
            <Button variant="secondary" icon={<Sparkles className="size-4" />} onClick={() => setSeedOpen(true)}>
              Cargar carta base
            </Button>
            <Button icon={<Plus className="size-4" />} onClick={() => setNewOpen(true)}>
              Nuevo plato
            </Button>
          </>
        }
      />
      {rows.length > 0 && (
        <FilterBar>
          <SearchInput value={q} onChange={setQ} placeholder="Buscar plato, categoría o área" />
          <FilterSelect label="Categoría" value={cat} onChange={setCat} options={[{ value: 'todas', label: 'Todas las categorías' }, ...catNames.map((c) => ({ value: c, label: c }))]} />
          <FilterSelect label="Disponibilidad" value={avail} onChange={setAvail} options={[
            { value: 'todos', label: 'Disponibles y agotados' },
            { value: 'si', label: 'Solo disponibles' },
            { value: 'no', label: 'Solo agotados' },
          ]} />
          <ResultCount shown={shown.length} total={rows.length} noun="platos" />
        </FilterBar>
      )}
      <Panel bodyClass="p-0">
        {menu.isLoading ? (
          <Spinner />
        ) : menu.isError ? (
          <div className="p-5">
            <ErrorNote error={menu.error} />
          </div>
        ) : !rows.length ? (
          <Empty icon={<Fish className="size-5" />} title="La carta de este local está vacía" action={<Button onClick={() => setSeedOpen(true)}>Cargar carta base</Button>}>
            Agrega platos uno por uno o carga una carta base de cevichería para empezar a vender.
          </Empty>
        ) : !shown.length ? (
          <Empty icon={<Fish className="size-5" />} title="Ningún plato coincide">Prueba con otro nombre o categoría.</Empty>
        ) : (
          <>
          <Table head={['Plato', 'Área', 'Mesa', 'Para llevar', 'Delivery', 'Disponible']}>
            {paged.slice.map((r) => (
              <tr key={r.product.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <CatIcon name={r.product.category?.name} />
                    <div>
                      <button className="text-left font-semibold text-cobalt" onClick={() => setEdit(r.product)}>{r.product.name} · Editar</button>
                      <p className="text-xs text-ink-3">{r.product.category?.name ?? 'Sin categoría'}</p>
                    </div>
                  </div>
                </td>
                <td className="text-ink-2">{r.area}</td>
                {CHANNELS.map((c) => (
                  <td key={c}>{r.byChannel[c] ? <PriceCell bp={r.byChannel[c]!} /> : <AddPrice like={Object.values(r.byChannel)[0]!} channel={c} />}</td>
                ))}
                <td>
                  <AvailToggle list={Object.values(r.byChannel) as BranchProduct[]} />
                </td>
              </tr>
            ))}
          </Table>
          <Pager {...paged} />
          </>
        )}
      </Panel>
      {edit && <EditDish key={edit.id} product={edit} onClose={() => setEdit(null)} />}
      <CopyMenu open={copyOpen} onClose={() => setCopyOpen(false)} branches={others} />
      <NewDish open={newOpen} onClose={() => setNewOpen(false)} />
      <SeedMenu open={seedOpen} onClose={() => setSeedOpen(false)} />
    </>
  )
}

function CatIcon({ name }: { name?: string }) {
  const Icon = categoryIcon(name)
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-celeste-bg text-celeste-ink" aria-hidden>
      <Icon className="size-4" />
    </span>
  )
}

function bpBody(bp: BranchProduct, patch: Partial<BranchProduct>) {
  return {
    price: patch.price ?? bp.price,
    taxTreatmentCode: bp.taxTreatmentCode ?? null,
    visible: patch.visible ?? bp.visible,
    blocked: patch.blocked ?? bp.blocked,
    blockReason: patch.blocked ? 'Sin stock' : null,
    preparationArea: bp.preparationArea ? { id: bp.preparationArea.id } : null,
  }
}

function PriceCell({ bp }: { bp: BranchProduct }) {
  const [v, setV] = useState(String(bp.price))
  const save = useAction((price: number) => api.put(`/branch-products/${bp.id}`, bpBody(bp, { price })), { invalidate: [['menu']], success: 'Precio actualizado' })
  const dirty = Number(v) !== Number(bp.price)
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        if (dirty && Number(v) >= 0) save.mutate(Number(v))
      }}
    >
      <span className="text-sm text-ink-3">S/</span>
      <Input value={v} onChange={(e) => setV(e.target.value)} type="number" step="0.5" min={0} className="num h-9 w-24 px-2" aria-label={`Precio ${bp.salesChannel}`} />
      {dirty && (
        <button type="submit" className="grid size-8 place-items-center rounded-sm bg-cobalt text-white" aria-label="Guardar precio">
          <Check className="size-4" />
        </button>
      )}
    </form>
  )
}

/** Un plato creado sin precio en un canal no se vende ahí: aquí se le agrega. */
function AddPrice({ like, channel }: { like: BranchProduct; channel: SalesChannel }) {
  const { b, br } = useScope()
  const [v, setV] = useState('')
  const save = useAction(
    () => api.post('/branch-products', {
      business: { id: b }, branch: { id: br }, product: { id: like.product.id }, preparationArea: like.preparationArea ? { id: like.preparationArea.id } : null,
      salesChannel: channel, price: Number(v), taxTreatmentCode: like.taxTreatmentCode ?? '10', visible: true, blocked: false,
    }),
    { invalidate: [['menu']], success: 'Precio agregado' },
  )
  return (
    <form className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (v !== '' && Number(v) >= 0) save.mutate(undefined) }}>
      <span className="text-sm text-ink-3">S/</span>
      <Input value={v} onChange={(e) => setV(e.target.value)} type="number" step="0.5" min={0} placeholder="Sin precio" className="num h-9 w-24 px-2" aria-label={`Agregar precio ${channel}`} />
      {v !== '' && (
        <button type="submit" disabled={save.isPending} className="grid size-8 place-items-center rounded-sm bg-cobalt text-white" aria-label="Guardar precio">
          <Check className="size-4" />
        </button>
      )}
    </form>
  )
}

function AvailToggle({ list }: { list: BranchProduct[] }) {
  const on = list.some((bp) => bp.visible && !bp.blocked)
  const act = useAction(
    async () => {
      for (const bp of list) await api.put(`/branch-products/${bp.id}`, bpBody(bp, { visible: true, blocked: on }))
    },
    { invalidate: [['menu']], success: on ? 'Plato bloqueado' : 'Plato disponible' },
  )
  return (
    <button onClick={() => act.mutate(undefined)} disabled={act.isPending} className="press" aria-label={on ? 'Bloquear plato' : 'Habilitar plato'}>
      <Badge tone={on ? 'limon' : 'chicha'} dot>
        {on ? 'Disponible' : 'Bloqueado'}
      </Badge>
    </button>
  )
}

type PartRow = { id: string; qty: string }
const partsOk = (parts: PartRow[]) => parts.length > 0 && parts.every((p) => p.id && Number(p.qty) > 0) && new Set(parts.map((p) => p.id)).size === parts.length

function useActiveIngredients(enabled = true) {
  const { b } = useScope()
  return useQuery({ queryKey: ['ingredients', b], queryFn: () => api.get<Ingredient[]>('/ingredients/active', { businessId: b }), enabled })
}

function RecipeFields({ parts, onChange, extra = [] }: { parts: PartRow[]; onChange: (p: PartRow[]) => void; extra?: { id: number; name: string; baseUnit: string }[] }) {
  const active = useActiveIngredients().data ?? []
  // Un insumo desactivado que sigue en la receta se muestra para poder cambiarlo.
  const options = [...active, ...extra.filter((x) => !active.some((a) => a.id === x.id)).map((x) => ({ ...x, name: `${x.name} · inactivo` }))]
  const repeated = new Set(parts.filter((p) => p.id).map((p) => p.id)).size < parts.filter((p) => p.id).length
  const set = (i: number, patch: Partial<PartRow>) => onChange(parts.map((p, j) => (i === j ? { ...p, ...patch } : p)))
  return (
    <div className="space-y-2 sm:col-span-2">
      <p className="font-semibold">Receta por plato</p>
      {parts.map((part, i) => (
        <div key={i} className="flex gap-2">
          <Select aria-label="Insumo" value={part.id} onChange={(e) => set(i, { id: e.target.value })}>
            <option value="">Elegir insumo</option>
            {options.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.baseUnit})</option>)}
          </Select>
          <Input aria-label="Cantidad por plato" type="number" min="0" step="any" value={part.qty} onChange={(e) => set(i, { qty: e.target.value })} />
          {parts.length > 1 && <Button variant="ghost" onClick={() => onChange(parts.filter((_, j) => j !== i))}>Quitar</Button>}
        </div>
      ))}
      {repeated && <p className="text-sm text-chicha-ink">Un insumo está repetido. Deja una sola línea con la cantidad total.</p>}
      <Button variant="secondary" onClick={() => onChange([...parts, { id: '', qty: '1' }])}>Añadir insumo</Button>
    </div>
  )
}

interface RecipePart { ingredientId: number; name: string; baseUnit: string; quantity: number }

function EditDish({ product, onClose }: { product: BranchProduct['product']; onClose: () => void }) {
  const { b, br } = useScope()
  const cats = useCategories()
  const [f, setF] = useState({ name: product.name, categoryId: product.category?.id ?? 0, active: product.active !== false })
  const withRecipe = product.type === 'PREPARADO'
  const recipe = useQuery({
    queryKey: ['recipe', b, product.id], enabled: withRecipe, staleTime: 0, gcTime: 0,
    queryFn: () => api.get<RecipePart[]>(`/menu/dishes/${product.id}/recipe`, { businessId: b, branchId: br }),
  })
  const [draft, setDraft] = useState<PartRow[] | null>(null)
  const stored = (recipe.data ?? []).map((x) => ({ id: String(x.ingredientId), qty: String(Number(x.quantity)) }))
  const parts = draft ?? (stored.length ? stored : [{ id: '', qty: '1' }])
  const changed = draft !== null && JSON.stringify(draft) !== JSON.stringify(stored)
  const save = useAction(
    async () => {
      // La receta va primero: si algo no es válido, no se guarda nada.
      if (changed) await api.put(`/menu/dishes/${product.id}/recipe`, { businessId: b, branchId: br, parts: parts.map((p) => ({ ingredientId: Number(p.id), quantity: Number(p.qty) })) })
      await api.put(`/products/${product.id}`, { name: f.name.trim(), categoryId: f.categoryId, active: f.active })
    },
    { invalidate: [['menu'], ['recipe']], success: changed ? 'Plato y receta actualizados' : 'Plato actualizado', onSuccess: onClose },
  )
  return (
    <Dialog
      open
      onClose={onClose}
      title="Editar plato"
      width="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button disabled={!f.name.trim() || !f.categoryId || (changed && !partsOk(parts))} loading={save.isPending} onClick={() => save.mutate(undefined)}>Guardar</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre">{(id) => <Input id={id} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <Field label="Categoría">
          {(id) => (
            <Select id={id} value={f.categoryId} onChange={(e) => setF({ ...f, categoryId: Number(e.target.value) })}>
              <option value={0}>Elige categoría</option>
              {cats.data?.filter((c) => c.active && c.type === 'PRODUCTO').map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}
            </Select>
          )}
        </Field>
        <label className="flex gap-2 sm:col-span-2">
          <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />
          Activo en la carta del negocio
        </label>
        {withRecipe && (recipe.isLoading ? <Spinner /> : recipe.isError ? <div className="sm:col-span-2"><ErrorNote error={recipe.error} /></div> : (
          <>
            <RecipeFields parts={parts} onChange={setDraft} extra={(recipe.data ?? []).map((x) => ({ id: x.ingredientId, name: x.name, baseUnit: x.baseUnit }))} />
            <p className="text-sm text-ink-3 sm:col-span-2">El cambio vale para todos tus locales y para los pedidos nuevos; los ya tomados no cambian.</p>
          </>
        ))}
      </div>
    </Dialog>
  )
}

function CopyMenu({ open, onClose, branches }: { open: boolean; onClose: () => void; branches: Branch[] }) {
  const { b, br } = useScope()
  const [from, setFrom] = useState('')
  const source = from || String(branches[0]?.id ?? '')
  const act = useAction(() => api.post<number>('/menu/copy', { businessId: b, branchId: br, fromBranchId: Number(source) }), {
    invalidate: [['menu']],
    success: (n) => (n ? `${n} platos agregados. Registra el stock de sus insumos en Inventario.` : 'Este local ya tiene todos esos platos'),
    onSuccess: onClose,
  })
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Traer platos de otro local"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!source}>Traer platos</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Local de origen">
          {(id) => (
            <Select id={id} value={source} onChange={(e) => setFrom(e.target.value)}>
              {branches.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </Select>
          )}
        </Field>
        <p className="text-sm text-ink-2">Agrega los platos que a este local le faltan, con los mismos precios y recetas. Luego puedes cambiar los precios aquí sin afectar al otro local. El stock no se copia.</p>
      </div>
    </Dialog>
  )
}

function NewDish({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { b, br } = useScope()
  const qc = useQueryClient()
  const cats = useCategories()
  const areas = useAreas()
  const [name, setName] = useState('')
  const [cat, setCat] = useState('')
  const [newCat, setNewCat] = useState('')
  const [desc, setDesc] = useState('')
  const [img, setImg] = useState('')
  const [area, setArea] = useState('')
  const [prices, setPrices] = useState<Record<SalesChannel, string>>({ MESA: '', LLEVAR: '', DELIVERY: '' })
  const [parts, setParts] = useState([{id: '', qty: '1'}])
  const ingredients = useActiveIngredients(open)
  const productCats = (cats.data ?? []).filter((c) => c.type === 'PRODUCTO' && c.active)
  const activeAreas = (areas.data ?? []).filter((a) => a.active)
  const areaId = area || String(activeAreas[0]?.id ?? '')

  const act = useAction(
    async () => {
      await api.post('/menu/dishes', {
        businessId: b, branchId: br, name: name.trim(), code: 'P' + crypto.randomUUID().slice(0, 12),
        categoryId: cat ? Number(cat) : null, categoryName: newCat.trim(), areaId: Number(areaId),
        description: desc.trim() || null, imageUrl: img.trim() || null,
        parts: parts.map(p => ({ingredientId: Number(p.id), quantity: Number(p.qty)})),
        prices: Object.fromEntries(CHANNELS.filter(c => prices[c] !== '').map(c => [c, Number(prices[c])]))
      })
    },
    {
      invalidate: [['menu'], ['categories']],
      success: 'Plato creado. Revisa que sus insumos tengan stock.',
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ['balances'] })
        setName('')
        setParts([{id: '', qty: '1'}])
        setDesc('')
        setImg('')
        setPrices({ MESA: '', LLEVAR: '', DELIVERY: '' })
        onClose()
      },
    },
  )

  const valid = partsOk(parts) && name.trim() && areaId && CHANNELS.some((c) => prices[c] !== '' && Number(prices[c]) >= 0) && (cat || newCat.trim())

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nuevo plato"
      width="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!valid}>
            Crear plato
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {areas.isSuccess && !activeAreas.length && (
          <p className="rounded-md bg-aji-bg px-4 py-3 text-sm text-aji-ink sm:col-span-2">Falta un área de cocina. <Link className="font-semibold underline" to="/gestion/mesas">Créala en Mesas y cocina</Link>.</p>
        )}
        {ingredients.isSuccess && !ingredients.data.length && (
          <p className="rounded-md bg-aji-bg px-4 py-3 text-sm text-aji-ink sm:col-span-2">Cada plato necesita al menos un insumo. <Link className="font-semibold underline" to="/gestion/inventario">Créalos en Inventario</Link>.</p>
        )}
        <Field label="Nombre" className="sm:col-span-2">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ceviche de conchas negras" autoFocus />}</Field>
        <Field label="Categoría">
          {(id) => (
            <Select id={id} value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Nueva categoría…</option>
              {productCats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {!cat ? (
          <Field label="Nombre de la categoría">{(id) => <Input id={id} value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Ceviches" />}</Field>
        ) : (
          <Field label="Área de preparación">
            {(id) => (
              <Select id={id} value={areaId} onChange={(e) => setArea(e.target.value)}>
                {activeAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        {!cat && (
          <Field label="Área de preparación" className="sm:col-span-2">
            {(id) => (
              <Select id={id} value={areaId} onChange={(e) => setArea(e.target.value)}>
                {!activeAreas.length && <option value="">Crea áreas en Mesas y cocina</option>}
                {activeAreas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          {CHANNELS.map((c) => (
            <Field key={c} label={`Precio ${c === 'MESA' ? 'mesa' : c === 'LLEVAR' ? 'para llevar' : 'delivery'}`}>
              {(id) => <Input id={id} type="number" min={0} step="0.5" value={prices[c]} onChange={(e) => setPrices((p) => ({ ...p, [c]: e.target.value }))} placeholder="S/" />}
            </Field>
          ))}
        </div>
        <Field label="Descripción" className="sm:col-span-2">{(id) => <Textarea id={id} value={desc} onChange={(e) => setDesc(e.target.value)} />}</Field>
        <Field label="URL de foto (opcional)">{(id) => <Input id={id} value={img} onChange={(e) => setImg(e.target.value)} placeholder="https://…" />}</Field>
        <RecipeFields parts={parts} onChange={setParts} />
      </div>
    </Dialog>
  )
}

function SeedMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { b, br } = useScope()
  const qc = useQueryClient()
  const [log, setLog] = useState<{ step: string; ok: boolean; detail?: string }[]>([])
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    setLog([])
    await loadSampleMenu(b, br, (step, ok, detail) => setLog((l) => [...l, { step, ok, detail }]))
    setBusy(false)
    qc.invalidateQueries({ queryKey: ['menu'] })
    qc.invalidateQueries({ queryKey: ['categories'] })
  }
  return (
    <Dialog
      open={open}
      onClose={() => !busy && (setLog([]), onClose())}
      title="Cargar carta base"
      footer={
        log.length && !busy ? (
          <Button onClick={() => (setLog([]), onClose())}>Listo</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Cancelar
            </Button>
            <Button onClick={run} loading={busy}>
              Cargar 10 platos
            </Button>
          </>
        )
      }
    >
      {log.length ? (
        <ul className="max-h-[50vh] space-y-1 overflow-y-auto text-sm">
          {log.map((l, i) => (
            <li key={i} className="flex gap-2">
              {l.ok ? <Check className="size-4 text-limon-ink" /> : <X className="size-4 text-chicha-ink" />}
              <span>
                {l.step}
                {l.detail && <span className="block text-chicha-ink">{l.detail}</span>}
              </span>
            </li>
          ))}
          {busy && <li className="text-ink-3">Trabajando…</li>}
        </ul>
      ) : (
        <p className="text-sm text-ink-2">
          Crea ceviches, entradas, calientes y bebidas con precio para mesa, para llevar y delivery ({soles(2)} más en delivery), una receta simple por plato y 200 porciones de stock
          registradas como compra. Requiere áreas Barra fría, Cocina caliente y Bebidas (o usa la primera área disponible).
        </p>
      )}
    </Dialog>
  )
}
