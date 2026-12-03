import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Receipt as ReceiptIcon } from 'lucide-react'
import { useReceipts, useSeries } from '../lib/queries'
import { Badge, Empty, ErrorNote, PageHeader, Panel, Spinner, Table } from '../components/ui'
import { DateFilter, FilterBar, FilterSelect, formatDateTime, inRange, matches, Pager, rangeLabel, ResultCount, SearchInput, useDateRange, usePaged } from '../components/Filters'
import { receiptStatusLabel, soles } from '../lib/format'
import type { Receipt, Series } from '../lib/types'

export function receiptCode(r: Receipt, series?: Series[]) {
  const s = series?.find((x) => x.id === r.receiptSeriesId)
  return `${s?.series ?? 'S/S'}-${String(r.number).padStart(8, '0')}`
}

type Kind = 'todos' | 'BOLETA' | 'FACTURA'
type State = 'todos' | 'validos' | 'BORRADOR' | 'ANULADO'

export default function Comprobantes() {
  const receipts = useReceipts()
  const series = useSeries()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<Kind>('todos')
  const [state, setState] = useState<State>('todos')
  const [range, setRange] = useDateRange('30d')

  const all = useMemo(
    () => [...(receipts.data ?? [])].sort((a, b) => (b.recordDate ?? '').localeCompare(a.recordDate ?? '') || b.id - a.id),
    [receipts.data],
  )
  const hasDates = all.some((r) => r.recordDate)
  const typeOf = (r: Receipt) => series.data?.find((x) => x.id === r.receiptSeriesId)?.type

  const list = useMemo(
    () =>
      all.filter((r) => {
        if (kind !== 'todos' && typeOf(r) !== kind) return false
        if (state === 'validos' && (r.status === 'BORRADOR' || r.status === 'ANULADO')) return false
        if (state !== 'todos' && state !== 'validos' && r.status !== state) return false
        if (hasDates && !inRange(r.recordDate, range)) return false
        const code = receiptCode(r, series.data)
        return matches(q, code, code.replace(/-0+/, '-'), r.number, r.customerName, r.customerDocumentNumber, Number(r.total).toFixed(2))
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [all, kind, state, range, q, series.data, hasDates],
  )
  const paged = usePaged(list, 50, `${q}|${kind}|${state}|${JSON.stringify(range)}`)
  const valid = list.filter((r) => r.status !== 'BORRADOR' && r.status !== 'ANULADO')

  return (
    <>
      <PageHeader
        title="Comprobantes"
        description={`${valid.length.toLocaleString('es-PE')} válidos por ${soles(valid.reduce((t, r) => t + Number(r.total), 0))}${hasDates ? ` · ${rangeLabel(range).toLowerCase()}` : ''}. Abre uno para verlo o imprimirlo.`}
      />
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Número (B001-123), cliente, DNI/RUC o monto" />
        {hasDates && <DateFilter value={range} onChange={setRange} />}
        <FilterSelect label="Tipo" value={kind} onChange={setKind} options={[
          { value: 'todos', label: 'Boletas y facturas' },
          { value: 'BOLETA', label: 'Solo boletas' },
          { value: 'FACTURA', label: 'Solo facturas' },
        ]} />
        <FilterSelect label="Estado" value={state} onChange={setState} options={[
          { value: 'todos', label: 'Todos los estados' },
          { value: 'validos', label: 'Emitidos y aceptados' },
          { value: 'BORRADOR', label: 'Borradores' },
          { value: 'ANULADO', label: 'Anulados' },
        ]} />
        <ResultCount shown={list.length} total={all.length} noun="comprobantes" />
      </FilterBar>
      <Panel bodyClass="p-0">
        {receipts.isLoading ? (
          <Spinner />
        ) : receipts.isError ? (
          <div className="p-5">
            <ErrorNote error={receipts.error} />
          </div>
        ) : !all.length ? (
          <Empty icon={<ReceiptIcon className="size-5" />} title="Aún no hay comprobantes">Se emiten al terminar un cobro en Caja.</Empty>
        ) : !list.length ? (
          <Empty icon={<ReceiptIcon className="size-5" />} title="Ningún comprobante coincide">Prueba con otro número, cliente o periodo.</Empty>
        ) : (
          <>
            <Table head={hasDates ? ['Fecha', 'Número', 'Cliente', 'Tipo', 'Estado', 'Total'] : ['Número', 'Cliente', 'Tipo', 'Estado', 'Total']}>
              {paged.slice.map((r) => {
                const t = typeOf(r)
                return (
                  <tr key={r.id} className="cursor-pointer hover:bg-cobalt-50/60" onClick={() => nav(`/comprobantes/${r.id}`)}>
                    {hasDates && <td className="num whitespace-nowrap text-ink-2">{formatDateTime(r.recordDate)}</td>}
                    <td className="num font-semibold">{receiptCode(r, series.data)}</td>
                    <td className="max-w-56 truncate">
                      {r.customerName ?? <span className="text-ink-3">—</span>}
                      {r.customerDocumentNumber && <span className="num block text-xs text-ink-3">{r.customerDocumentType ?? 'Doc.'} {r.customerDocumentNumber}</span>}
                    </td>
                    <td className="text-ink-2">{t === 'FACTURA' ? 'Factura' : 'Boleta'}</td>
                    <td>
                      <Badge tone={r.status === 'BORRADOR' ? 'aji' : r.status === 'ANULADO' || r.status === 'RECHAZADO' ? 'chicha' : 'limon'}>{receiptStatusLabel[r.status]}</Badge>
                    </td>
                    <td className="num font-semibold">{soles(r.total)}</td>
                  </tr>
                )
              })}
            </Table>
            <Pager {...paged} />
          </>
        )}
      </Panel>
    </>
  )
}
