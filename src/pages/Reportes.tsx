import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Printer } from 'lucide-react'
import { api } from '../lib/api'
import { useScope, useSession } from '../lib/session'
import { useOrders, usePayments, useReceipts, useSeries, useShifts } from '../lib/queries'
import type { Branch, Business, OrderItem, Receipt } from '../lib/types'
import { Badge, Button, ErrorNote, PageHeader, Panel, Spinner, Table } from '../components/ui'
import { BarList } from '../components/BarList'
import { channelLabel, dateTime, methodLabel, num, orderStatusLabel, soles } from '../lib/format'
import { receiptCode } from './Comprobantes'
import { ColumnChart, type ColumnDatum } from '../components/ColumnChart'
import { DateFilter, formatDateTime, inRange, parseLocal, rangeBounds, rangeLabel, useDateRange, type DateRange } from '../components/Filters'
import { localDate } from '../lib/dates'

const SOLD = ['CONFIRMADO', 'PREPARANDO', 'LISTO', 'ENTREGADO', 'CERRADO']
const ITEM_SAMPLE = 150

function dayKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Reportes() {
  const { b, br, business, branch } = useScope()
  const s = useSession()
  const orders = useOrders()
  const payments = usePayments()
  const receipts = useReceipts()
  const series = useSeries()
  const shifts = useShifts()
  const [range, setRange] = useDateRange('7d')
  // Con un backend sin fechas en las vistas, el reporte usa todo el historial.
  const hasDates = (receipts.data ?? []).some((r) => r.recordDate) || (orders.data ?? []).some((o) => o.recordDate)
  const within = (value: string | null | undefined) => !hasDates || inRange(value, range)

  const ordersR = useMemo(() => (orders.data ?? []).filter((o) => within(o.recordDate)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders.data, range, hasDates])
  const sold = useMemo(() => ordersR.filter((o) => SOLD.includes(o.status)), [ordersR])
  const items = useQuery({
    queryKey: ['report-items', b, br, sold.map((o) => o.id).join(',')],
    enabled: !!orders.data,
    queryFn: async () => {
      const recent = [...sold].sort((x, y) => y.id - x.id).slice(0, ITEM_SAMPLE)
      const all: OrderItem[] = []
      for (let i = 0; i < recent.length; i += 8) {
        const chunk = await Promise.all(recent.slice(i, i + 8).map((o) => api.get<OrderItem[]>(`/orders/${o.id}/items`, { businessId: b, branchId: br }).catch(() => [])))
        chunk.forEach((c) => all.push(...c))
      }
      return { all, sampled: recent.length }
    },
  })

  const issued = (receipts.data ?? []).filter((r) => r.status !== 'BORRADOR' && r.status !== 'ANULADO' && within(r.recordDate))
  const totalSales = issued.reduce((t, r) => t + Number(r.total), 0)
  const avgTicket = issued.length ? totalSales / issued.length : 0
  const verified = (payments.data ?? []).filter((p) => p.status === 'VERIFICADO' && p.direction === 'INGRESO' && within(p.recordDate))
  const tips = verified.reduce((t, p) => t + Number(p.tip ?? 0), 0)

  const byMethod = useMemo(() => {
    const m = new Map<string, { v: number; n: number }>()
    for (const p of verified) {
      const k = methodLabel[p.method] ?? p.method
      const cur = m.get(k) ?? { v: 0, n: 0 }
      m.set(k, { v: cur.v + Number(p.amount), n: cur.n + 1 })
    }
    return [...m.entries()].map(([label, x]) => ({ label, value: x.v, hint: `${x.n} pagos` })).sort((a, z) => z.value - a.value)
  }, [verified])

  const byChannel = useMemo(() => {
    const m = new Map<string, { v: number; n: number }>()
    for (const o of sold) {
      const k = channelLabel[o.salesChannel]
      const cur = m.get(k) ?? { v: 0, n: 0 }
      m.set(k, { v: cur.v + Number(o.total), n: cur.n + 1 })
    }
    return [...m.entries()].map(([label, x]) => ({ label, value: x.v, hint: `${x.n} pedidos` })).sort((a, z) => z.value - a.value)
  }, [sold])

  const topProducts = useMemo(() => {
    const m = new Map<string, { q: number; v: number }>()
    for (const it of items.data?.all ?? []) {
      if (it.status === 'ANULADO' || it.status === 'PENDIENTE') continue
      const cur = m.get(it.description) ?? { q: 0, v: 0 }
      m.set(it.description, { q: cur.q + Number(it.quantity), v: cur.v + Number(it.total) })
    }
    return [...m.entries()].map(([label, x]) => ({ label, value: x.q, hint: soles(x.v), amount: x.v })).sort((a, z) => z.value - a.value)
  }, [items.data])

  const byStatus = useMemo(() => {
    const m = new Map<string, number>()
    for (const o of ordersR) m.set(o.status, (m.get(o.status) ?? 0) + 1)
    return [...m.entries()].sort((a, z) => z[1] - a[1])
  }, [ordersR])

  const byDay = useMemo<ColumnDatum[]>(() => {
    if (!hasDates) return []
    const sums = new Map<string, { v: number; n: number }>()
    let first: Date | null = null
    let last: Date | null = null
    for (const r of issued) {
      const d = parseLocal(r.recordDate)
      if (!d) continue
      const k = dayKey(d)
      const cur = sums.get(k) ?? { v: 0, n: 0 }
      sums.set(k, { v: cur.v + Number(r.total), n: cur.n + 1 })
      if (!first || d < first) first = d
      if (!last || d > last) last = d
    }
    const [from, to] = rangeBounds(range)
    const start = from ?? first
    const end = to ? new Date(to.getTime() - 1) : last
    if (!start || !end) return []
    const out: ColumnDatum[] = []
    const today = dayKey(new Date())
    for (let d = new Date(start.getFullYear(), start.getMonth(), start.getDate()); d <= end && out.length < 400; d.setDate(d.getDate() + 1)) {
      const k = dayKey(d)
      const x = sums.get(k) ?? { v: 0, n: 0 }
      out.push({
        key: k,
        label: String(d.getDate()),
        title: d.toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: '2-digit' }) + (k === today ? ' (hoy, en curso)' : ''),
        value: x.v,
        hint: `${x.n} comprobantes`,
        muted: k === today,
      })
    }
    return out
  }, [issued, range, hasDates])

  const byHour = useMemo<ColumnDatum[]>(() => {
    if (!hasDates) return []
    const sums = Array.from({ length: 24 }, () => ({ v: 0, n: 0 }))
    for (const r of issued) {
      const d = parseLocal(r.recordDate)
      if (!d) continue
      sums[d.getHours()].v += Number(r.total)
      sums[d.getHours()].n += 1
    }
    const used = sums.map((x, h) => ({ ...x, h })).filter((x) => x.n > 0)
    if (!used.length) return []
    const lo = Math.min(...used.map((x) => x.h))
    const hi = Math.max(...used.map((x) => x.h))
    return sums.slice(lo, hi + 1).map((x, i) => ({
      key: String(lo + i),
      label: `${lo + i}h`,
      title: `De ${lo + i}:00 a ${lo + i}:59`,
      value: x.v,
      hint: `${x.n} comprobantes`,
    }))
  }, [issued, hasDates])

  const shiftsR = (shifts.data ?? []).filter((sh) => within(sh.openedAt))

  function exportCsv() {
    const rows = [
      ['Reporte de ventas', business.name, branch.name, hasDates ? rangeLabel(range) : 'Todo el historial', new Date().toLocaleString('es-PE')],
      [],
      ['Fecha', 'Comprobante', 'Cliente', 'Documento', 'Estado', 'Sin IGV', 'IGV', 'Total'],
      ...issued.map((r) => [formatDateTime(r.recordDate), receiptCode(r, series.data), r.customerName ?? '', r.customerDocumentNumber ?? '', r.status, (Number(r.total) - Number(r.tax)).toFixed(2), r.tax, r.total]),
      [],
      ['Día', 'Ventas', 'Comprobantes'],
      ...byDay.map((d) => [d.title, d.value, d.hint ?? '']),
      [],
      ['Medio de pago', 'Importe'],
      ...byMethod.map((x) => [x.label, x.value]),
      [],
      ['Producto', 'Unidades', 'Importe'],
      ...topProducts.map((x) => [x.label, x.value, x.amount]),
    ]
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `reporte-${business.name.replace(/\s+/g, '-').toLowerCase()}-${localDate()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const loading = orders.isLoading || receipts.isLoading || payments.isLoading

  return (
    <>
      <PageHeader
        title="Reportes"
        description={`${business.name} · ${branch.name} · ${hasDates ? rangeLabel(range).toLowerCase() : 'todo el historial'}. Cifras calculadas con las operaciones registradas; anulados excluidos.`}
        actions={
          <>
            <Button variant="secondary" icon={<Printer className="size-4" />} onClick={() => window.print()}>
              Imprimir / PDF
            </Button>
            <Button icon={<Download className="size-4" />} onClick={exportCsv} disabled={loading}>
              Exportar Excel (CSV)
            </Button>
          </>
        }
      />
      {hasDates && (
        <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
          <DateFilter value={range} onChange={setRange} />
        </div>
      )}
      {loading ? (
        <Spinner label="Calculando reportes" />
      ) : receipts.isError ? (
        <ErrorNote error={receipts.error} />
      ) : (
        <div className="space-y-6">
          <section className="grid overflow-hidden rounded-lg border border-line bg-surface sm:grid-cols-2 xl:grid-cols-4">
            <Fig label="Ventas con comprobante" value={soles(totalSales)} sub={`${issued.length} comprobantes emitidos`} />
            <Fig label="Ticket promedio" value={soles(avgTicket)} sub="Total ÷ comprobantes" />
            <Fig label="Cobros verificados" value={soles(verified.reduce((t, p) => t + Number(p.amount), 0))} sub={`${verified.length} pagos`} />
            <Fig label="Propinas" value={soles(tips)} sub="Separadas de la venta" last />
          </section>

          {hasDates && (
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <Panel title="Ventas por día">
                <ColumnChart data={byDay} format={soles} />
              </Panel>
              <Panel title="Ventas por hora">
                <ColumnChart data={byHour} format={soles} labelEvery={1} />
              </Panel>
            </div>
          )}

          <div className="grid gap-6 xl:grid-cols-3">
            <Panel title="Platos más vendidos" className="xl:col-span-1">
              {items.isLoading ? <Spinner /> : <BarList data={topProducts.slice(0, 10)} format={(v) => `${num(v)} u.`} empty="Aún no hay platos vendidos" />}
              {items.data && items.data.sampled >= ITEM_SAMPLE && <p className="mt-3 text-xs text-ink-3">Calculado con los {ITEM_SAMPLE} pedidos más recientes del periodo.</p>}
            </Panel>
            <Panel title="Cobros por medio de pago">
              <BarList data={byMethod} format={soles} empty="Aún no hay cobros verificados" />
            </Panel>
            <Panel title="Ventas por canal">
              <BarList data={byChannel} format={soles} empty="Aún no hay pedidos confirmados" />
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Panel title="Comprobantes emitidos" bodyClass="p-0">
              {!issued.length ? (
                <p className="p-6 text-center text-sm text-ink-3">Sin comprobantes emitidos.</p>
              ) : (
                <Table compact head={hasDates ? ['Fecha', 'Número', 'Cliente', 'Total'] : ['Número', 'Sin IGV', 'IGV', 'Total']}>
                  {[...issued].sort((x, y) => y.id - x.id).slice(0, 15).map((r) => (
                    <tr key={r.id}>
                      {hasDates && <td className="num whitespace-nowrap text-ink-2">{formatDateTime(r.recordDate)}</td>}
                      <td className="num font-semibold">{receiptCode(r, series.data)}</td>
                      {hasDates && <td className="max-w-40 truncate">{r.customerName ?? '—'}</td>}
                      {!hasDates && <td className="num">{soles(Number(r.total) - Number(r.tax))}</td>}
                      {!hasDates && <td className="num">{soles(r.tax)}</td>}
                      <td className="num font-semibold">{soles(r.total)}</td>
                    </tr>
                  ))}
                </Table>
              )}
            </Panel>
            <Panel title="Pedidos por estado" bodyClass="p-0">
              <Table compact head={['Estado', 'Pedidos']}>
                {byStatus.map(([st, n]) => (
                  <tr key={st}>
                    <td>{orderStatusLabel[st] ?? st}</td>
                    <td className="num font-semibold">{n}</td>
                  </tr>
                ))}
              </Table>
            </Panel>
          </div>

          <Panel title="Arqueos de caja" bodyClass="p-0">
            {!shiftsR.length ? (
              <p className="p-6 text-center text-sm text-ink-3">Sin turnos en este periodo.</p>
            ) : (
              <Table head={['Apertura', 'Cierre', 'Fondo', 'Esperado', 'Contado', 'Diferencia']}>
                {[...shiftsR].reverse().slice(0, 31).map((sh) => (
                  <tr key={sh.id}>
                    <td>{dateTime(sh.openedAt)}</td>
                    <td>{sh.closedAt ? dateTime(sh.closedAt) : <Badge tone="limon">Abierto</Badge>}</td>
                    <td className="num">{soles(sh.openingFund)}</td>
                    <td className="num">{sh.expectedCash != null ? soles(sh.expectedCash) : '—'}</td>
                    <td className="num">{sh.countedCash != null ? soles(sh.countedCash) : '—'}</td>
                    <td className="num font-semibold">{sh.difference != null ? soles(sh.difference) : '—'}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Panel>

          {(s.isSuperAdmin || s.isAdmin) && <Companies range={hasDates ? range : null} />}
        </div>
      )}
    </>
  )
}

function Fig({ label, value, sub, last }: { label: string; value: string; sub: string; last?: boolean }) {
  return (
    <div className={`px-6 py-5 ${last ? '' : 'border-b border-line-2 sm:border-r xl:border-b-0'}`}>
      <p className="text-sm font-semibold text-ink-2">{label}</p>
      <p className="num mt-1 font-display text-4xl leading-none font-black">{value}</p>
      <p className="mt-2 text-sm text-ink-3">{sub}</p>
    </div>
  )
}

/** Comparativo entre las cevicherías a las que la cuenta tiene acceso. */
function Companies({ range }: { range: DateRange | null }) {
  const q = useQuery({
    queryKey: ['companies-report', range],
    queryFn: async () => {
      const businesses = await api.get<Business[]>('/businesses/active')
      const rows: { business: Business; branch: Branch; sales: number; receipts: number; denied: boolean }[] = []
      for (const biz of businesses) {
        const branches = await api.get<Branch[]>('/branches/active', { businessId: biz.id }).catch(() => [] as Branch[])
        for (const brn of branches) {
          try {
            const rs = await api.get<Receipt[]>('/billing/receipts', { businessId: biz.id, branchId: brn.id })
            const ok = rs.filter((r) => r.status !== 'BORRADOR' && r.status !== 'ANULADO' && (!range || inRange(r.recordDate, range)))
            rows.push({ business: biz, branch: brn, sales: ok.reduce((t, r) => t + Number(r.total), 0), receipts: ok.length, denied: false })
          } catch {
            rows.push({ business: biz, branch: brn, sales: 0, receipts: 0, denied: true })
          }
        }
      }
      return rows.filter((r) => !r.denied)
    },
    staleTime: 60_000,
  })
  const rows = q.data ?? []
  const companies = new Set(rows.map((r) => r.business.id)).size
  return (
    <Panel title={`Comparativo de empresas · ${companies} ${companies === 1 ? 'cevichería' : 'cevicherías'}`}>
      {q.isLoading ? (
        <Spinner />
      ) : q.isError ? (
        <ErrorNote error={q.error} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <BarList data={rows.map((r) => ({ label: `${r.business.name} · ${r.branch.name}`, value: r.sales, hint: `${r.receipts} comprobantes` }))} format={soles} empty="No tienes acceso a otras empresas" />
          <Table compact head={['Empresa', 'RUC', 'Local', 'Ventas']}>
            {rows.map((r) => (
              <tr key={`${r.business.id}-${r.branch.id}`}>
                <td className="font-semibold">{r.business.name}</td>
                <td className="num text-ink-2">{r.business.ruc ?? '—'}</td>
                <td>{r.branch.name}</td>
                <td className="num font-semibold">{soles(r.sales)}</td>
              </tr>
            ))}
          </Table>
        </div>
      )}
    </Panel>
  )
}
