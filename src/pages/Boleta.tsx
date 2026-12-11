import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowLeft, Printer } from 'lucide-react'
import { api } from '../lib/api'
import { useScope } from '../lib/session'
import { useSeries } from '../lib/queries'
import type { CustomerSnapshot, Issuer, Receipt, ReceiptItem } from '../lib/types'
import { Badge, Button, ErrorNote, Spinner } from '../components/ui'
import { finalFee, receiptStatusLabel, soles } from '../lib/format'
import { receiptCode } from './Comprobantes'
import Logo from '../components/Logo'
import { WaveRule } from '../components/Sea'

export default function Boleta() {
  const { id } = useParams()
  const rid = Number(id)
  const { b, br, business } = useScope()
  const series = useSeries()
  const q = useQuery({
    queryKey: ['receipt-full', b, br, rid],
    queryFn: async () => {
      const opt = { businessId: b, branchId: br }
      const [receipt, items] = await Promise.all([
        api.get<Receipt>(`/billing/receipts/${rid}`, opt),
        api.get<ReceiptItem[]>(`/billing/receipts/${rid}/items`, opt),
      ])
      const issuer = await api.get<Issuer>(`/billing/receipts/${rid}/issuer`, opt).catch(() => null)
      const customer = await api.get<CustomerSnapshot>(`/billing/receipts/${rid}/customer-snapshot`, opt).catch(() => null)
      return { receipt, items, issuer, customer }
    },
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorNote error={q.error} />
  const { receipt: r, items, issuer, customer } = q.data
  const s = series.data?.find((x) => x.id === r.receiptSeriesId)
  const isFactura = s?.type === 'FACTURA'
  const code = receiptCode(r, series.data)
  const taxed = Number(r.tax) > 0
  const fee = finalFee(r, items)
  const rates = [...new Set(items.map((x) => Number(x.taxRate ?? 0)))]
  // Los comprobantes emitidos antes no guardaron el tratamiento y se muestran tal como salieron.
  const exempt = items.length > 0 && items.every((x) => x.taxTreatmentCode === '20')

  return (
    <div>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link to="/comprobantes" className="inline-flex items-center gap-2 font-semibold text-cobalt hover:underline">
          <ArrowLeft className="size-4" /> Comprobantes
        </Link>
        <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>
          Imprimir
        </Button>
      </div>

      <motion.article
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
        className="mx-auto w-full max-w-[420px] bg-surface px-7 py-8 shadow-pop print:max-w-none print:shadow-none"
      >
        <header className="text-center">
          <Logo width={230} className="mx-auto" />
          <p className="mt-3 text-lg font-extrabold uppercase">{issuer?.legalName ?? business.legalName ?? business.name}</p>
          {(issuer?.ruc || business.ruc) && <p className="num text-sm">RUC {issuer?.ruc || business.ruc}</p>}
          {issuer?.address && <p className="text-sm text-ink-2">{issuer.address}</p>}
        </header>

        <div className="my-5 rounded-md border-2 border-abyss py-3 text-center">
          <p className="text-sm font-bold uppercase">{isFactura ? 'Factura de venta' : 'Boleta de venta'}</p>
          <p className="num font-display text-3xl font-black">{code}</p>
        </div>

        <dl className="space-y-0.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-3">Cliente</dt>
            <dd className="text-right font-semibold">{customer?.customerName ?? 'CLIENTE VARIOS'}</dd>
          </div>
          {customer?.documentNumber && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-3">{customer.documentType ?? 'Doc.'}</dt>
              <dd className="num">{customer.documentNumber}</dd>
            </div>
          )}
          {customer?.address && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-3">Dirección</dt>
              <dd className="text-right">{customer.address}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3">
            <dt className="text-ink-3">Fecha de emisión</dt>
            <dd className="num text-right">{issuedAt(r.recordDate)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-3">Moneda</dt>
            <dd>Soles (PEN)</dd>
          </div>
        </dl>

        <table className="mt-5 w-full border-t border-dashed border-ink-3 text-sm">
          <thead>
            <tr className="text-left text-xs text-ink-3 uppercase">
              <th className="py-2">Cant.</th>
              <th className="py-2">Descripción</th>
              <th className="py-2 text-right">Importe</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.id} className="align-top">
                <td className="num py-1 pr-2">{Number(it.quantity)}</td>
                <td className="py-1">
                  {it.description}
                  {it.unitValue != null && <span className="num block text-xs text-ink-3">{soles(it.unitValue)} c/u</span>}
                </td>
                <td className="num py-1 text-right">{soles(it.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-3 space-y-1 border-t border-dashed border-ink-3 pt-3 text-sm">
          {!taxed && <Line label="Subtotal" value={soles(r.subtotal)} />}
          {Number(r.discount) > 0 && <Line label="Descuentos" value={`− ${soles(r.discount)}`} />}
          {fee > 0 && <Line label="Envío" value={soles(fee)} />}
          {taxed && <Line label="Op. gravada" value={soles(Number(r.total) - Number(r.tax))} />}
          {taxed && <Line label={rates.length === 1 ? `IGV (${Number((rates[0] * 100).toFixed(2))} %)` : 'IGV'} value={soles(r.tax)} />}
          {exempt && <Line label="Op. exonerada" value={soles(r.total)} />}
          {exempt && <Line label="IGV" value={soles(0)} />}
          <div className="flex items-baseline justify-between pt-2">
            <dt className="font-extrabold uppercase">Importe total</dt>
            <dd className="num font-display text-4xl font-black">{soles(r.total)}</dd>
          </div>
        </dl>

        <footer className="mt-6 space-y-2 text-center text-xs text-ink-3">
          {exempt && <p className="font-semibold text-ink-2">SERVICIOS PRESTADOS EN LA AMAZONÍA REGIÓN SELVA PARA SER CONSUMIDOS EN LA MISMA</p>}
          <Badge tone={r.status === 'BORRADOR' ? 'aji' : 'limon'} className="no-print">
            {receiptStatusLabel[r.status]}
          </Badge>
          <p>Comprobante emitido localmente en Cevichavo. Su envío a SUNAT depende del proveedor de facturación configurado.</p>
          <p>Este establecimiento cuenta con un <b className="text-ink-2">Libro de Reclamaciones</b> a tu disposición. Solicítalo en caja.</p>
          <WaveRule className="mx-auto" />
          <p className="font-semibold text-ink-2">¡Gracias por tu visita! Vuelve pronto por tu ceviche.</p>
        </footer>
      </motion.article>
    </div>
  )
}

function issuedAt(iso?: string | null) {
  const d = new Date(iso ?? '')
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-2">{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  )
}
