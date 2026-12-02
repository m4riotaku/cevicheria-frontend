import { useNavigate } from 'react-router-dom'
import { Receipt as ReceiptIcon } from 'lucide-react'
import { useReceipts, useSeries } from '../lib/queries'
import { Badge, Empty, ErrorNote, PageHeader, Panel, Spinner, Table } from '../components/ui'
import { receiptStatusLabel, soles } from '../lib/format'
import type { Receipt, Series } from '../lib/types'

export function receiptCode(r: Receipt, series?: Series[]) {
  const s = series?.find((x) => x.id === r.receiptSeriesId)
  return `${s?.series ?? 'S/S'}-${String(r.number).padStart(8, '0')}`
}

export default function Comprobantes() {
  const receipts = useReceipts()
  const series = useSeries()
  const nav = useNavigate()
  const list = [...(receipts.data ?? [])].sort((a, b) => b.id - a.id)
  const issued = list.filter((r) => r.status !== 'BORRADOR' && r.status !== 'ANULADO')

  return (
    <>
      <PageHeader
        title="Comprobantes"
        description={`${issued.length} emitidos por ${soles(issued.reduce((t, r) => t + Number(r.total), 0))}. Abre uno para verlo o imprimirlo.`}
      />
      <Panel bodyClass="p-0">
        {receipts.isLoading ? (
          <Spinner />
        ) : receipts.isError ? (
          <div className="p-5">
            <ErrorNote error={receipts.error} />
          </div>
        ) : !list.length ? (
          <Empty icon={<ReceiptIcon className="size-5" />} title="Aún no hay comprobantes">Se emiten al terminar un cobro en Caja.</Empty>
        ) : (
          <Table head={['Número', 'Tipo', 'Estado', 'Total']}>
            {list.map((r) => {
              const s = series.data?.find((x) => x.id === r.receiptSeriesId)
              return (
                <tr key={r.id} className="cursor-pointer hover:bg-cobalt-50/60" onClick={() => nav(`/comprobantes/${r.id}`)}>
                  <td className="num font-semibold">{receiptCode(r, series.data)}</td>
                  <td className="text-ink-2">{s?.type === 'FACTURA' ? 'Factura' : 'Boleta'}</td>
                  <td>
                    <Badge tone={r.status === 'BORRADOR' ? 'aji' : r.status === 'ANULADO' || r.status === 'RECHAZADO' ? 'chicha' : 'limon'}>{receiptStatusLabel[r.status]}</Badge>
                  </td>
                  <td className="num font-semibold">{soles(r.total)}</td>
                </tr>
              )
            })}
          </Table>
        )}
      </Panel>
    </>
  )
}
