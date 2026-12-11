import { api, errorMessage } from './api'
import type { Account, Branch, BranchProduct, Business, Category, DiningTable, Employee, Ingredient, PrepArea, Product, Register, Series, UserBusiness, Warehouse } from './types'
import { localDate } from './dates'

export type Progress = (step: string, ok: boolean, detail?: string) => void

async function step<T>(label: string, report: Progress, fn: () => Promise<T>): Promise<T | null> {
  try {
    const r = await fn()
    report(label, true)
    return r
  } catch (e) {
    report(label, false, errorMessage(e))
    return null
  }
}

export interface NewBusinessInput {
  name: string
  legalName: string
  ruc: string
  branchName: string
  address: string
  district: string
  province: string
  department: string
  phone: string
}

export async function createBusinessWithBranch(input: NewBusinessInput, report: Progress, existing: Business | null = null) {
  const business = existing ?? await step('Negocio registrado', report, () =>
    api.post<Business>('/businesses', {
      name: input.name.trim(),
      legalName: input.legalName.trim() || null,
      ruc: input.ruc.trim() || null,
      currencyCode: 'PEN',
      businessFormat: 'Cevichería',
      active: true,
    }),
  )
  if (!business) return null
  const branch = await step('Local creado', report, () =>
    api.post<Branch>('/branches', {
      name: input.branchName.trim() || 'Local principal',
      address: input.address.trim() || null,
      active: true,
      department: input.department.trim() || null,
      province: input.province.trim() || null,
      district: input.district.trim() || null,
      phone: input.phone.trim() || null,
      timezone: 'America/Lima',
      dineInEnabled: true,
      takeoutEnabled: true,
      deliveryEnabled: true,
      reservationsEnabled: false,
      publicMenuEnabled: false,
    }, { businessId: business.id }),
  )
  if (!branch) return { business, branch: null }
  return { business, branch }
}

/** Separa el nombre de un área, caja o cuenta del local al que pertenece. */
const LOCAL_MARK = ' — '

export interface Responsible { firstNames: string; lastNames: string; dni: string }

/**
 * Deja un local listo para vender: responsable, almacén, áreas, mesas, cuentas, caja y series.
 * Solo crea lo que falta, así que se puede repetir sin duplicar nada.
 */
export async function prepareBranch(b: number, br: number, user: { id: number; email: string }, person: Responsible | null, report: Progress) {
  const scope = { businessId: b, branchId: br }
  async function missing<T>(label: string, found: T | undefined, create: () => Promise<T>) {
    if (!found) return step(label, report, create)
    report(`${label} (ya existía)`, true)
    return found
  }
  const current = await step('Revisión de lo que ya existe', report, async () => {
    const [branches, members, staff, warehouses, areas, tables, accounts, registers, series] = await Promise.all([
      api.get<Branch[]>('/branches', { businessId: b }),
      api.get<UserBusiness[]>(`/businesses/${b}/users`),
      api.get<Employee[]>(`/businesses/${b}/branches/${br}/employees`),
      api.get<Warehouse[]>(`/warehouses/branch/${br}`, { businessId: b }),
      api.get<PrepArea[]>('/orders-catalog/areas', scope),
      api.get<DiningTable[]>('/orders-catalog/tables', scope),
      api.get<Account[]>('/billing/accounts', scope),
      api.get<Register[]>('/billing/registers', scope),
      api.get<Series[]>('/billing/series', scope),
    ])
    return { branches, members, staff, warehouses, areas, tables, accounts, registers, series }
  })
  if (!current) return
  // Estos nombres no se repiten en toda la cevichería: desde el segundo local llevan el nombre del local.
  const here = current.branches.find((x) => x.id === br)
  const first = current.branches.every((x) => x.id >= br)
  const named = (name: string) => (first || !here ? name : `${name}${LOCAL_MARK}${here.name}`.slice(0, 120))

  const mine = current.members.find((m) => m.userId === user.id)
  let employeeId = mine?.employeeId ?? null
  if (!employeeId && person) {
    const created = await step('Tu ficha de empleado', report, async () => {
      const e = await api.post<Employee>(`/businesses/${b}/employees`, {
        firstNames: person.firstNames.trim(), lastNames: person.lastNames.trim(), documentType: 'DNI', documentNumber: person.dni,
        hireDate: localDate(), phone: null, email: user.email, terminationDate: null, notes: null, active: true,
      })
      const link = { userId: user.id, employeeId: e.id, owner: true, active: true }
      await (mine ? api.put(`/businesses/${b}/users/${mine.id}`, link) : api.post(`/businesses/${b}/users`, link))
      return e
    })
    employeeId = created?.id ?? null
  }
  if (employeeId) {
    await missing('Asignación a este local', current.staff.find((e) => e.id === employeeId), () =>
      api.post<Employee>(`/businesses/${b}/branches/${br}/employee-assignments`, { employeeId, active: true }))
  }
  await missing('Almacén principal', current.warehouses.find((w) => w.active), () =>
    api.post<Warehouse>('/warehouses', { business: { id: b }, branch: { id: br }, name: named('Almacén principal'), active: true }))
  // Si el dueño ya creó sus propias áreas o mesas, no se le agregan otras.
  if (current.areas.some((a) => a.active)) report('Áreas de cocina (ya existían)', true)
  else for (const name of ['Barra fría', 'Cocina caliente', 'Bebidas']) {
    await step(`Área ${name}`, report, () => api.post<PrepArea>('/orders-catalog/areas', { ...scope, name: named(name), printerDestination: null }))
  }
  if (current.tables.length) report('Mesas (ya existían)', true)
  else await step('8 mesas', report, async () => {
    for (let i = 1; i <= 8; i++) {
      await api.post('/orders-catalog/tables', { ...scope, number: String(i), zone: i <= 6 ? 'Salón' : 'Terraza', capacity: i % 3 === 0 ? 6 : 4, status: 'DISPONIBLE' })
    }
  })
  const account = (label: string, name: string, type: Account['type']) =>
    missing(label, current.accounts.find((a) => a.type === type && a.active), () =>
      api.post<Account>('/billing/accounts', { ...scope, name: named(name), type, currencyCode: 'PEN', identifier: null, openingBalance: 0, active: true }))
  const cash = await account('Cuenta de efectivo', 'Efectivo caja', 'EFECTIVO')
  await account('Cuenta Yape/Plin', 'Yape / Plin', 'BILLETERA')
  await account('Cuenta POS', 'POS tarjetas', 'POS')
  if (cash) await missing('Caja 1', current.registers.find((r) => r.active), () => api.post<Register>('/billing/registers', { ...scope, name: named('Caja 1'), cashAccountId: cash.id, active: true }))
  // Los locales comparten RUC: el servidor da a cada uno la siguiente serie libre (B001, B002…).
  for (const type of ['BOLETA', 'FACTURA']) {
    await missing(`Serie de ${type.toLowerCase()}s`, current.series.find((x) => x.active && x.type?.toUpperCase() === type), () =>
      api.post<Series>('/billing/series', { ...scope, type, series: null, active: true }))
  }
}

export interface MenuSeedItem {
  name: string
  category: string
  price: number
  area: 'Barra fría' | 'Cocina caliente' | 'Bebidas'
  description: string
}

export const SAMPLE_MENU: MenuSeedItem[] = [
  { name: 'Ceviche clásico', category: 'Ceviches', price: 32, area: 'Barra fría', description: 'Pescado del día, limón, ají limo, camote y choclo.' },
  { name: 'Ceviche mixto', category: 'Ceviches', price: 38, area: 'Barra fría', description: 'Pescado, pulpo, calamar y langostinos.' },
  { name: 'Leche de tigre', category: 'Ceviches', price: 18, area: 'Barra fría', description: 'Con chicharrón de calamar.' },
  { name: 'Tiradito al ají amarillo', category: 'Ceviches', price: 30, area: 'Barra fría', description: 'Láminas de pescado en crema de ají amarillo.' },
  { name: 'Causa acevichada', category: 'Entradas', price: 24, area: 'Barra fría', description: 'Causa limeña con topping acevichado.' },
  { name: 'Jalea mixta', category: 'Calientes', price: 42, area: 'Cocina caliente', description: 'Frituras de mariscos y pescado con yuca y sarsa.' },
  { name: 'Arroz con mariscos', category: 'Calientes', price: 36, area: 'Cocina caliente', description: 'Arroz norteño con mariscos y parmesano.' },
  { name: 'Chicharrón de pescado', category: 'Calientes', price: 34, area: 'Cocina caliente', description: 'Con yuca frita y salsa tártara.' },
  { name: 'Chicha morada 1 L', category: 'Bebidas', price: 14, area: 'Bebidas', description: 'Jarra de chicha morada de la casa.' },
  { name: 'Limonada frozen', category: 'Bebidas', price: 12, area: 'Bebidas', description: 'Vaso de 500 ml.' },
]

/**
 * Carga una carta de ejemplo con precios por canal, receta simple (1 insumo por plato) y stock inicial,
 * para que el local pueda confirmar pedidos (el backend descuenta inventario al confirmar).
 */
export async function loadSampleMenu(b: number, br: number, report: Progress, stockPerItem = 200) {
  const areas = await api.get<PrepArea[]>('/orders-catalog/areas', { businessId: b, branchId: br })
  const warehouses = await api.get<Warehouse[]>(`/warehouses/branch/${br}`, { businessId: b }).catch(() => [] as Warehouse[])
  const warehouse = warehouses.find((w) => w.active)
  if (!warehouse || !areas.length) {
    report('Este local aún no está preparado', false, 'Entra a Mi negocio y usa «Preparar este local»')
    return
  }
  const cats = await api.get<Category[]>('/categories', { businessId: b })
  const catByName = new Map(cats.map((c) => [`${c.type}:${c.name}`, c]))
  async function category(name: string, type: 'PRODUCTO' | 'INSUMO') {
    const key = `${type}:${name}`
    if (catByName.has(key)) return catByName.get(key)!
    const c = await api.post<Category>('/categories', { business: { id: b }, name, type, active: true })
    catByName.set(key, c)
    return c
  }
  const insumos = await category('Preparaciones', 'INSUMO')
  const stamp = Date.now().toString(36).slice(-4).toUpperCase()
  const stockLines: StockLine[] = []
  const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase()
  // Los platos e insumos son de toda la cevichería: lo que otro local ya creó se reutiliza aquí.
  const [onMenu, products, ingredients] = await Promise.all([
    api.get<BranchProduct[]>(`/branch-products/branch/${br}`, { businessId: b }),
    api.get<Product[]>('/products', { businessId: b }),
    api.get<Ingredient[]>('/ingredients', { businessId: b }),
  ])

  for (const [i, item] of SAMPLE_MENU.entries()) {
    if (onMenu.some((x) => same(x.product.name, item.name))) {
      report(`${item.name} (ya está en tu carta)`, true)
      continue
    }
    await step(item.name, report, async () => {
      const area = areas.find((a) => same(a.name.split(LOCAL_MARK)[0], item.area)) ?? areas[0]
      if (!area) throw new Error('Crea primero las áreas de preparación')
      const cat = await category(item.category, 'PRODUCTO')
      const code = `P${stamp}${String(i + 1).padStart(2, '0')}`
      const product = products.find((x) => same(x.name, item.name)) ?? await api.post<Product>('/products', {
        businessId: b, name: item.name, code, type: 'PREPARADO', categoryId: cat.id, directIngredientId: null,
        saleUnit: 'UND', imageUrl: null, taxCode: '10', description: item.description,
      })
      const recipe = await api.get<{ ingredientId: number }[]>(`/menu/dishes/${product.id}/recipe`, { businessId: b, branchId: br })
      let ingredient = ingredients.find((x) => same(x.name, `Porción ${item.name}`))
      if (!recipe.length) {
        ingredient ??= await api.post<Ingredient>('/ingredients', {
          business: { id: b }, name: `Porción ${item.name}`, code: `I${stamp}${String(i + 1).padStart(2, '0')}`,
          baseUnit: 'UND', active: true, perishable: true, category: { id: insumos.id },
        })
        await api.put(`/menu/dishes/${product.id}/recipe`, { businessId: b, branchId: br, parts: [{ ingredientId: ingredient.id, quantity: 1 }] })
      } else if (!recipe.some((x) => x.ingredientId === ingredient?.id)) ingredient = undefined // tiene receta propia: su stock lo pone el local
      for (const channel of ['MESA', 'LLEVAR', 'DELIVERY'] as const) {
        await api.post('/branch-products', {
          business: { id: b }, branch: { id: br }, product: { id: product.id }, preparationArea: { id: area.id },
          salesChannel: channel, price: channel === 'MESA' ? item.price : item.price + (channel === 'DELIVERY' ? 2 : 0),
          taxTreatmentCode: '10', visible: true, blocked: false,
        })
      }
      if (ingredient) stockLines.push({ ingredientId: ingredient.id, qty: stockPerItem, unitCost: round(item.price * 0.35) })
    })
  }
  if (stockLines.length) {
    await step('Stock inicial (compra confirmada)', report, () => stockIn(b, br, warehouse.id, stockLines, 'Stock inicial de la carta'))
  }
}

export interface StockLine {
  ingredientId: number
  qty: number
  unitCost: number
  /** Vencimiento del lote (AAAA-MM-DD); obligatorio para insumos perecibles. */
  dueOn?: string | null
}

/**
 * Ingreso de stock. El backend solo crea saldos y lotes al confirmar una compra,
 * así que se registra una compra (borrador → detalles → CONFIRMADA) al proveedor elegido.
 * Si el insumo es perecible, después se fija el vencimiento del lote creado.
 */
export interface StockInDoc {
  supplierId?: number | null
  type?: 'BOLETA' | 'FACTURA' | 'OTRO'
  series?: string
  number?: string
}

export async function stockIn(b: number, br: number, warehouseId: number, lines: StockLine[], notes: string, doc: StockInDoc = {}) {
  let supplierId = doc.supplierId ?? undefined
  if (!supplierId) {
    const suppliers = await api.get<{ id: number; active: boolean }[]>('/suppliers', { businessId: b })
    supplierId = suppliers.find((x) => x.active)?.id
  }
  if (!supplierId) {
    const created = await api.post<{ id: number }>('/suppliers', {
      businessId: b, name: 'Proveedor general (mercado)', documentType: 'OTRO', documentNumber: `SN-${String(Date.now()).slice(-9)}`,
      contactName: null, phone: null, email: null, address: null, creditDays: 0, active: true,
    })
    supplierId = created.id
  }
  // Un solo paso en el servidor: compra confirmada, stock, lotes y vencimientos, o nada.
  return api.post<{ id: number }>('/inventory-receipts', {
    businessId: b, branchId: br, warehouseId, supplierId, type: doc.type ?? 'OTRO',
    series: doc.series?.trim() || 'S/N', number: doc.number?.trim() || String(Date.now()).slice(-8), notes,
    lines: lines.map((l) => ({ ingredientId: l.ingredientId, quantity: l.qty, unitCost: l.unitCost, dueOn: l.dueOn ?? null })),
  })
}

function round(v: number) {
  return Math.round(v * 100) / 100
}
