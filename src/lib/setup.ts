import { api, errorMessage } from './api'
import type { Account, Branch, Business, Category, Employee, Ingredient, PrepArea, Product, Register, UserBusiness, Warehouse } from './types'
import { localDate, localDateTime } from './dates'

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

export async function createBusinessWithBranch(input: NewBusinessInput, report: Progress) {
  const business = await step('Negocio registrado', report, () =>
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

/** Deja un local listo para vender: responsable, almacén, áreas, mesas, cuentas, caja y series. */
export async function prepareBranch(b: number, br: number, user: { id: number; userName: string; email: string }, report: Progress) {
  // Empleado responsable vinculado a la cuenta actual
  const doc = String(Date.now()).slice(-8)
  const [first, ...rest] = (user.userName || user.email.split('@')[0]).split(/[\s._-]+/)
  const employee = await step('Empleado responsable', report, () =>
    api.post<Employee>(`/businesses/${b}/employees`, {
      firstNames: cap(first || 'Administrador'),
      lastNames: cap(rest.join(' ') || 'Cevichavo'),
      documentType: 'DNI',
      documentNumber: doc,
      hireDate: localDate(),
      phone: null,
      email: user.email,
      terminationDate: null,
      notes: 'Creado al preparar el local',
      active: true,
    }),
  )
  if (employee) {
    await step('Asignación al local', report, () => api.post(`/businesses/${b}/branches/${br}/employee-assignments`, { employeeId: employee.id, active: true }))
    await step('Cuenta vinculada al negocio', report, async () => {
      const members = await api.get<UserBusiness[]>(`/businesses/${b}/users`).catch(() => [] as UserBusiness[])
      const mine = members.find((m) => m.userId === user.id)
      if (mine) return api.put(`/businesses/${b}/users/${mine.id}`, { userId: user.id, employeeId: employee.id, owner: true, active: true })
      return api.post(`/businesses/${b}/users`, { userId: user.id, employeeId: employee.id, owner: true, active: true })
    })
  }
  await step('Almacén principal', report, () => api.post<Warehouse>('/warehouses', { business: { id: b }, branch: { id: br }, name: 'Almacén principal', active: true }))
  const areas: PrepArea[] = []
  for (const name of ['Barra fría', 'Cocina caliente', 'Bebidas']) {
    const a = await step(`Área ${name}`, report, () => api.post<PrepArea>('/orders-catalog/areas', { businessId: b, branchId: br, name, printerDestination: null }))
    if (a) areas.push(a)
  }
  for (let i = 1; i <= 8; i++) {
    await step(`Mesa ${i}`, report, () =>
      api.post('/orders-catalog/tables', { businessId: b, branchId: br, number: String(i), zone: i <= 6 ? 'Salón' : 'Terraza', capacity: i % 3 === 0 ? 6 : 4, status: 'DISPONIBLE' }),
    )
  }
  const cash = await step('Cuenta de efectivo', report, () =>
    api.post<Account>('/billing/accounts', { businessId: b, branchId: br, name: 'Efectivo caja', type: 'EFECTIVO', currencyCode: 'PEN', identifier: null, openingBalance: 0, active: true }),
  )
  await step('Cuenta Yape/Plin', report, () =>
    api.post<Account>('/billing/accounts', { businessId: b, branchId: br, name: 'Yape / Plin', type: 'BILLETERA', currencyCode: 'PEN', identifier: null, openingBalance: 0, active: true }),
  )
  await step('Cuenta POS', report, () =>
    api.post<Account>('/billing/accounts', { businessId: b, branchId: br, name: 'POS tarjetas', type: 'POS', currencyCode: 'PEN', identifier: null, openingBalance: 0, active: true }),
  )
  if (cash) await step('Caja 1', report, () => api.post<Register>('/billing/registers', { businessId: b, branchId: br, name: 'Caja 1', cashAccountId: cash.id, active: true }))
  await step('Serie de boletas B001', report, () => api.post('/billing/series', { businessId: b, branchId: br, type: 'BOLETA', series: 'B001', active: true }))
  await step('Serie de facturas F001', report, () => api.post('/billing/series', { businessId: b, branchId: br, type: 'FACTURA', series: 'F001', active: true }))
  return { employee, areas }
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
  let warehouse = warehouses.find((w) => w.active) ?? null
  if (!warehouse) warehouse = await step('Almacén principal', report, () => api.post<Warehouse>('/warehouses', { business: { id: b }, branch: { id: br }, name: 'Almacén principal', active: true }))
  if (!warehouse) return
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

  for (const [i, item] of SAMPLE_MENU.entries()) {
    await step(item.name, report, async () => {
      const area = areas.find((a) => a.name.toLowerCase() === item.area.toLowerCase()) ?? areas[0]
      if (!area) throw new Error('Crea primero las áreas de preparación')
      const cat = await category(item.category, 'PRODUCTO')
      const code = `P${stamp}${String(i + 1).padStart(2, '0')}`
      const product = await api.post<Product>('/products', {
        businessId: b, name: item.name, code, type: 'PREPARADO', categoryId: cat.id, directIngredientId: null,
        saleUnit: 'UND', imageUrl: null, taxCode: '10', description: item.description,
      })
      const ingredient = await api.post<Ingredient>('/ingredients', {
        business: { id: b }, name: `Porción ${item.name}`, code: `I${stamp}${String(i + 1).padStart(2, '0')}`,
        baseUnit: 'UNIT', active: true, perishable: true, category: { id: insumos.id },
      })
      const recipe = await api.post<{ id: number }>('/recipes', {
        business: { id: b }, product: { id: product.id }, version: 1, servings: 1, yieldRatio: 1, active: true,
        instructions: 'Receta base: 1 porción preparada.',
      })
      await api.post('/recipe-ingredients', { business: { id: b }, recipe: { id: recipe.id }, ingredient: { id: ingredient.id }, baseQuantity: 1 })
      for (const channel of ['MESA', 'LLEVAR', 'DELIVERY'] as const) {
        await api.post('/branch-products', {
          business: { id: b }, branch: { id: br }, product: { id: product.id }, preparationArea: { id: area.id },
          salesChannel: channel, price: channel === 'MESA' ? item.price : item.price + (channel === 'DELIVERY' ? 2 : 0),
          taxTreatmentCode: '10', visible: true, blocked: false,
        })
      }
      stockLines.push({ ingredientId: ingredient.id, qty: stockPerItem, unitCost: round(item.price * 0.35) })
    })
  }
  if (stockLines.length) {
    await step('Stock inicial (compra confirmada)', report, () => stockIn(b, br, warehouse!.id, stockLines, 'Stock inicial de la carta'))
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
  const total = round(lines.reduce((t, l) => t + l.qty * l.unitCost, 0))
  const today = localDate()
  const purchase = await api.post<{ id: number }>('/purchases', {
    businessId: b, branchId: br, supplierId, purchaseOrderId: null, sourcePurchaseId: null, type: doc.type ?? 'OTRO',
    series: doc.series?.trim() || 'S/N', number: doc.number?.trim() || String(Date.now()).slice(-8), recordDate: today, expirationDate: null,
    currencyCode: 'PEN', subtotal: total, tax: 0, total, status: 'BORRADOR', notes,
  })
  const details: { id: number; line: StockLine }[] = []
  for (const l of lines) {
    const amount = round(l.qty * l.unitCost)
    const d = await api.post<{ id: number }>('/purchase-items', {
      businessId: b, branchId: br, purchaseId: purchase.id, ingredientId: l.ingredientId, warehouseId,
      receivedAt: localDateTime(), presentationQuantity: l.qty, acceptedBaseQuantity: l.qty,
      rejectedBaseQuantity: 0, grossWeight: null, tareWeight: null, temperature: null, acceptedTotalCost: amount,
      subtotal: amount, tax: 0, total: amount, rejectionReason: null, evidenceUrl: null,
    })
    details.push({ id: d.id, line: l })
  }
  await api.put(`/purchases/${purchase.id}`, { status: 'CONFIRMADA' }, { businessId: b })
  for (const { id, line } of details) {
    if (!line.dueOn) continue
    const lots = await api.get<{ id: number; code: string }[]>(`/inventory-batches/ingredient/${line.ingredientId}`, { businessId: b })
    const lot = lots.find((x) => x.code === `COMPRA-${purchase.id}-${id}`)
    if (lot) await api.put(`/inventory-batches/${lot.id}`, { dueOn: line.dueOn }, { businessId: b })
  }
  return purchase
}

function round(v: number) {
  return Math.round(v * 100) / 100
}

function cap(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}
