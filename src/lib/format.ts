const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 })
const plain = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 })

/** Envío que paga el cliente. Con IGV, el pedido guarda la base y el impuesto por separado. */
export function finalFee(x: { tax: number | string; deliveryFee?: number | string; total: number | string }, items: { total: number | string }[]) {
  if (!(Number(x.deliveryFee) > 0)) return 0
  return Number(x.tax) > 0 ? Math.round((Number(x.total) - items.reduce((s, i) => s + Number(i.total), 0)) * 100) / 100 : Number(x.deliveryFee)
}

export const soles = (v: number | string | null | undefined) => money.format(Number(v ?? 0)).replace('PEN', 'S/')
export const num = (v: number | string | null | undefined) => plain.format(Number(v ?? 0))

export function round2(v: number) {
  return Math.round((v + Number.EPSILON) * 100) / 100
}

export function dateTime(iso: string | null | undefined) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export function shortTime(iso: string | null | undefined) {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
}

export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const channelLabel: Record<string, string> = { MESA: 'Mesa', LLEVAR: 'Para llevar', DELIVERY: 'Delivery' }

export const orderStatusLabel: Record<string, string> = {
  SOLICITADO: 'Solicitado',
  ABIERTO: 'Abierto',
  CONFIRMADO: 'En cocina',
  PREPARANDO: 'Preparando',
  LISTO: 'Listo',
  ENTREGADO: 'Entregado',
  CERRADO: 'Cerrado',
  RECHAZADO: 'Rechazado',
  ANULADO: 'Anulado',
  FUSIONADO: 'Fusionado',
}

export const itemStatusLabel: Record<string, string> = {
  PENDIENTE: 'Sin enviar',
  CONFIRMADO: 'En cola',
  PREPARANDO: 'Preparando',
  LISTO: 'Listo',
  ENTREGADO: 'Entregado',
  ANULADO: 'Anulado',
}

export const methodLabel: Record<string, string> = {
  EFECTIVO: 'Efectivo',
  YAPE: 'Yape',
  PLIN: 'Plin',
  TRANSFERENCIA: 'Transferencia',
  TARJETA: 'Tarjeta (POS)',
  OTRO: 'Otro',
}

export const receiptStatusLabel: Record<string, string> = {
  BORRADOR: 'Borrador',
  EMITIDO: 'Emitido',
  ENVIADO: 'Enviado',
  ACEPTADO: 'Aceptado',
  RECHAZADO: 'Rechazado',
  BAJA_PENDIENTE: 'Baja pendiente',
  ANULADO: 'Anulado',
}

export const deliveryStatusLabel: Record<string, string> = {
  PENDIENTE: 'Pendiente',
  ASIGNADO: 'Asignado',
  EN_RUTA: 'En ruta',
  ENTREGADO: 'Entregado',
  FALLIDO: 'Fallido',
}

export function initials(name: string | null | undefined) {
  if (!name) return '?'
  const parts = name.trim().split(/\s+|[._@-]/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?'
}
