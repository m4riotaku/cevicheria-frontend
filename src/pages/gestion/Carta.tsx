import { useMemo, useState } from 'react'
import { Check, Fish, Plus, Sparkles, X } from 'lucide-react'
import { categoryIcon } from '../../components/Sea'
import { api } from '../../lib/api'
import { useScope } from '../../lib/session'
import { useAction, useAreas, useCategories, useMenu } from '../../lib/queries'
import { loadSampleMenu, stockIn } from '../../lib/setup'
import type { BranchProduct, Category, Ingredient, Product, SalesChannel, Warehouse } from '../../lib/types'
import { Badge, Button, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Panel, Select, Spinner, Table, Textarea } from '../../components/ui'
import { soles } from '../../lib/format'
import { useQueryClient } from '@tanstack/react-query'
import { FilterBar, FilterSelect, matches, Pager, ResultCount, SearchInput, usePaged } from '../../components/Filters'

const CHANNELS: SalesChannel[] = ['MESA', 'LLEVAR', 'DELIVERY']

export default function Carta() {
  const menu = useMenu()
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
    return [...m.values()].sort((a, b) => (a.product.category?.name ?? '').localeCompare(b.product.category?.name ?? '') || a.product.name.localeCompare(b.product.name))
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
                      <p className="font-semibold">{r.product.name}</p>
                      <p className="text-xs text-ink-3">{r.product.category?.name ?? 'Sin categoría'}</p>
                    </div>
                  </div>
                </td>
                <td className="text-ink-2">{r.area}</td>
                {CHANNELS.map((c) => (
                  <td key={c}>{r.byChannel[c] ? <PriceCell bp={r.byChannel[c]!} /> : <span className="text-ink-3">—</span>}</td>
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
  const [stock, setStock] = useState('50')
  const productCats = (cats.data ?? []).filter((c) => c.type === 'PRODUCTO' && c.active)
  const activeAreas = (areas.data ?? []).filter((a) => a.active)
  const areaId = area || String(activeAreas[0]?.id ?? '')

  const act = useAction(
    async () => {
      let categoryId = Number(cat)
      if (!categoryId) {
        const c = await api.post<Category>('/categories', { business: { id: b }, name: newCat.trim() || 'Carta', type: 'PRODUCTO', active: true })
        categoryId = c.id
      }
      const code = `P${Date.now().toString(36).toUpperCase()}`
      const product = await api.post<Product>('/products', { businessId: b, name: name.trim(), code, type: 'PREPARADO', categoryId, directIngredientId: null, saleUnit: 'UND', imageUrl: img.trim() || null, taxCode: '10', description: desc.trim() || null })
      const insumoCat = (cats.data ?? []).find((c) => c.type === 'INSUMO') ?? (await api.post<Category>('/categories', { business: { id: b }, name: 'Preparaciones', type: 'INSUMO', active: true }))
      const ing = await api.post<Ingredient>('/ingredients', { business: { id: b }, name: `Porción ${name.trim()}`, code: `I${code.slice(1)}`, baseUnit: 'UNIT', active: true, perishable: true, category: { id: insumoCat.id } })
      const recipe = await api.post<{ id: number }>('/recipes', { business: { id: b }, product: { id: product.id }, version: 1, servings: 1, yieldRatio: 1, active: true, instructions: 'Receta base: 1 porción.' })
      await api.post('/recipe-ingredients', { business: { id: b }, recipe: { id: recipe.id }, ingredient: { id: ing.id }, baseQuantity: 1 })
      for (const c of CHANNELS) {
        if (prices[c] === '') continue
        await api.post('/branch-products', { business: { id: b }, branch: { id: br }, product: { id: product.id }, preparationArea: { id: Number(areaId) }, salesChannel: c, price: Number(prices[c]), taxTreatmentCode: '10', visible: true, blocked: false })
      }
      if (Number(stock) > 0) {
        const wh = (await api.get<Warehouse[]>(`/warehouses/branch/${br}`, { businessId: b })).find((w) => w.active)
        if (wh) await stockIn(b, br, wh.id, [{ ingredientId: ing.id, qty: Number(stock), unitCost: Math.round(Number(prices.MESA || prices.LLEVAR || 10) * 35) / 100 }], `Stock inicial ${name.trim()}`)
      }
    },
    {
      invalidate: [['menu'], ['categories']],
      success: 'Plato creado',
      onSuccess: () => {
        qc.invalidateQueries({ queryKey: ['balances'] })
        setName('')
        setDesc('')
        setImg('')
        setPrices({ MESA: '', LLEVAR: '', DELIVERY: '' })
        onClose()
      },
    },
  )

  const valid = name.trim() && areaId && CHANNELS.some((c) => prices[c] !== '' && Number(prices[c]) >= 0) && (cat || newCat.trim())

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
        <Field label="Porciones en stock" hint="Se registra como compra para que el plato se pueda vender.">
          {(id) => <Input id={id} type="number" min={0} value={stock} onChange={(e) => setStock(e.target.value)} />}
        </Field>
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
