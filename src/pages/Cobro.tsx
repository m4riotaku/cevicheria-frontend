import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowLeft, Banknote, Check, CreditCard, FileCheck2, Landmark } from 'lucide-react'
import { toast } from 'sonner'
import { api, ApiError, errorMessage, opKey } from '../lib/api'
import { useScope, useSession } from '../lib/session'
import { useAccounts, useEmployees, useMyEmployeeId, useOrder, useOrderItems, useRegisters, useSeries, useShifts, useTables } from '../lib/queries'
import type { Account, Bill, BillItem, Order, OrderItem, PaymentApplication, PaymentMethod, Receipt, ReceiptItem } from '../lib/types'
import { Badge, Button, cx, ErrorNote, Field, Input, OrderTag, Panel, Segmented, Select, Spinner } from '../components/ui'
import { finalFee, channelLabel, methodLabel, orderStatusLabel, round2, soles } from '../lib/format'
import { employeeName } from '../components/NewOrder'
import { BOLETA_ID_THRESHOLD, isValidDni, isValidForeignId, isValidRuc } from '../lib/peru'

// Yape y Plin usan sus logos oficiales: el negocio coloca los archivos que entregan esas apps
// en public/pagos/ (yape.png y plin.png). Si faltan, el botón muestra solo el nombre.
const METHODS: { m: PaymentMethod; icon?: typeof Banknote; logo?: string }[] = [
  { m: 'EFECTIVO', icon: Banknote },
  { m: 'YAPE', logo: '/pagos/yape.png' },
  { m: 'PLIN', logo: '/pagos/plin.png' },
  { m: 'TARJETA', icon: CreditCard },
  { m: 'TRANSFERENCIA', icon: Landmark },
]

function MethodMark({ icon: Icon, logo, label }: { icon?: typeof Banknote; logo?: string; label: string }) {
  const [failed, setFailed] = useState(false)
  if (logo && !failed) {
    return <img src={logo} alt="" aria-hidden className="h-6 w-auto max-w-14 rounded-sm object-contain" onError={() => setFailed(true)} title={label} />
  }
  if (Icon) return <Icon className="size-5" />
  return <span aria-hidden className="h-5" />
}

export default function Cobro() {
  const { orderId: idParam } = useParams()
  const orderId = Number(idParam)
  const { b, br } = useScope()
  const order = useOrder(orderId)
  const items = useOrderItems(orderId)
  const qc = useQueryClient()
  const tables = useTables()

  const billQ = useQuery({
    queryKey: ['bill-of', b, br, orderId],
    queryFn: async () => {
      const bills = await api.get<Bill[]>('/billing/bills', { businessId: b, branchId: br })
      return bills.find((x) => x.orderId === orderId && x.status !== 'ANULADA') ?? null
    },
    // Agregar platos anula la cuenta anterior: al entrar siempre se consulta la vigente.
    gcTime: 0,
  })
  const bill = billQ.data ?? null

  const apps = useQuery({
    queryKey: ['apps', b, br],
    queryFn: () => api.get<PaymentApplication[]>('/billing/payment-applications', { businessId: b, branchId: br }),
  })
  const paid = round2((apps.data ?? []).filter((a) => a.orderBillId === bill?.id && a.status === 'APLICADA').reduce((t, a) => t + Number(a.amount), 0))

  // Genera la cuenta y sus detalles automáticamente (idempotente).
  const preparing = useRef(false)
  const prepared = useRef<number | null>(null)
  const [prepError, setPrepError] = useState<string | null>(null)
  const live = useMemo(() => (items.data ?? []).filter((i) => i.status !== 'ANULADO'), [items.data])
  const o = order.data
  const confirmed = !!o && !['ABIERTO', 'SOLICITADO', 'ANULADO'].includes(o.status)

  useEffect(() => {
    if (!o || !confirmed || billQ.isLoading || items.isLoading || preparing.current || o.status === 'CERRADO' || (bill && prepared.current === bill.id)) return
    preparing.current = true
    ;(async () => {
      try {
        let current = bill
        if (!current) {
          try {
            current = await api.post<Bill>('/billing/bills', { businessId: b, branchId: br, orderId, customerId: null, number: 1, name: `Pedido ${o.number}` })
          } catch (e) {
            // Otro equipo abrió el cobro a la vez: se usa la cuenta que ya creó.
            if (!(e instanceof ApiError) || e.status !== 409) throw e
            current = (await api.get<Bill[]>('/billing/bills', { businessId: b, branchId: br })).find((x) => x.orderId === orderId && x.status !== 'ANULADA') ?? null
            if (!current) throw e
          }
        }
        if (current.status === 'ABIERTA') {
          const existing = await api.get<BillItem[]>(`/billing/bills/${current.id}/items`, { businessId: b, branchId: br })
          const fresh = await api.get<OrderItem[]>(`/orders/${orderId}/items`, { businessId: b, branchId: br })
          for (const it of fresh.filter((i) => i.status !== 'ANULADO')) {
            if (existing.some((e) => e.orderItemId === it.id)) continue
            await api.post('/billing/bill-items', {
              businessId: b, branchId: br, orderBillId: current.id, orderItemId: it.id, quantity: it.quantity,
              subtotal: it.subtotal, discount: discountOf(it), tax: it.tax, total: it.total,
            })
          }
        }
        prepared.current = current.id
        await Promise.all([['bill-of', b, br, orderId], ['order', b, br, orderId], ['order-items', b, br, orderId]].map((queryKey) => qc.invalidateQueries({ queryKey })))
        setPrepError(null)
        preparing.current = false
      } catch (e) {
        setPrepError(errorMessage(e))
        preparing.current = false
      }
    })()
  }, [o, confirmed, bill, billQ.isLoading, items.isLoading, b, br, orderId, qc])

  if (order.isLoading || billQ.isLoading) return <Spinner />
  if (order.isError || !o) return <ErrorNote error={order.error} />

  const remaining = bill ? round2(Number(bill.total) - paid) : Number(o.total)
  const isPaid = bill?.status === 'PAGADA'

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link to="/caja" className="press inline-grid size-10 place-items-center rounded-md border border-line bg-surface hover:bg-cobalt-50" aria-label="Volver a caja">
          <ArrowLeft className="size-5" />
        </Link>
        <h1 className="font-display text-4xl font-extrabold uppercase">Cobrar</h1>
        <OrderTag number={o.number} tone="aji" size="lg" />
        <span className="text-ink-2">
          {o.salesChannel === 'MESA' ? `Mesa ${tables.data?.find((t) => t.id === o.tableId)?.number ?? ''}` : channelLabel[o.salesChannel]} · {orderStatusLabel[o.status]}
        </span>
      </div>

      <Stepper step={!bill ? 0 : !isPaid ? 1 : 2} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {!confirmed ? (
            <ErrorNote>Primero envía el pedido a cocina. Solo se cobran pedidos confirmados.</ErrorNote>
          ) : prepError ? (
            <ErrorNote>
              No se pudo preparar la cuenta: {prepError}
              {o.salesChannel === 'DELIVERY' && ' Programa el envío desde el detalle del pedido.'}
            </ErrorNote>
          ) : !bill ? (
            <Spinner label="Preparando la cuenta" />
          ) : !isPaid ? (
            <PaymentForm bill={bill} remaining={remaining} order={o} />
          ) : (
            <ReceiptForm bill={bill} order={o} items={live} />
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Panel title="Detalle de la cuenta" bodyClass="p-0">
            <ul className="divide-y divide-line-2">
              {live.map((it) => (
                <li key={it.id} className="flex justify-between gap-3 px-5 py-2.5 text-sm">
                  <span>
                    <span className="num font-semibold">{Number(it.quantity)} ×</span> {it.description}
                  </span>
                  <span className="num">{soles(it.total)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t border-dashed border-line px-5 py-4 text-sm">
              {finalFee(o, live) > 0 && (
                <div className="flex justify-between text-ink-2">
                  <dt>Envío</dt>
                  <dd className="num">{soles(finalFee(o, live))}</dd>
                </div>
              )}
              {Number(o.tax) > 0 && (
                <div className="flex justify-between text-ink-2">
                  <dt>IGV incluido</dt>
                  <dd className="num">{soles(o.tax)}</dd>
                </div>
              )}
              <div className="flex justify-between text-ink-2">
                <dt>Pagado</dt>
                <dd className="num">{soles(paid)}</dd>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <dt className="font-bold">{isPaid ? 'Total pagado' : 'Saldo'}</dt>
                <dd className={cx('num font-display text-4xl font-black', isPaid ? 'text-limon-ink' : 'text-ink')}>{soles(isPaid ? bill?.total : remaining)}</dd>
              </div>
            </dl>
          </Panel>
        </aside>
      </div>
    </div>
  )
}

function discountOf(it: OrderItem) {
  return round2(Number(it.subtotal) + Number(it.tax) - Number(it.total))
}

function Stepper({ step }: { step: number }) {
  const steps = ['Cuenta', 'Pago', 'Comprobante']
  return (
    <ol className="grid grid-cols-3 gap-2">
      {steps.map((l, i) => (
        <li key={l} className="flex items-center gap-2">
          <span className={cx('grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold', i < step ? 'bg-cobalt text-white' : i === step ? 'bg-celeste text-abyss' : 'bg-line text-ink-3')}>
            {i < step ? <Check className="size-4" /> : i + 1}
          </span>
          <span className={cx('text-sm', i === step ? 'font-bold' : 'text-ink-2')}>{l}</span>
          {i < 2 && <span className={cx('h-0.5 flex-1 rounded-full', i < step ? 'bg-cobalt' : 'bg-line')} />}
        </li>
      ))}
    </ol>
  )
}

function accountFor(method: PaymentMethod, accounts: Account[], cashAccountId?: number) {
  const act = accounts.filter((a) => a.active)
  if (method === 'EFECTIVO') return act.find((a) => a.id === cashAccountId) ?? act.find((a) => a.type === 'EFECTIVO')
  if (method === 'TARJETA') return act.find((a) => a.type === 'POS') ?? act.find((a) => a.type === 'BANCO')
  if (method === 'TRANSFERENCIA') return act.find((a) => a.type === 'BANCO') ?? act.find((a) => a.type === 'BILLETERA')
  return act.find((a) => a.type === 'BILLETERA') ?? act.find((a) => a.type === 'BANCO')
}

function PaymentForm({ bill, remaining, order }: { bill: Bill; remaining: number; order: Order }) {
  const { b, br, branch } = useScope()
  const qc = useQueryClient()
  const accounts = useAccounts()
  const shifts = useShifts()
  const registers = useRegisters()
  const employees = useEmployees()
  const [method, setMethod] = useState<PaymentMethod>('EFECTIVO')
  const [amount, setAmount] = useState(String(remaining))
  const [received, setReceived] = useState('')
  const [tip, setTip] = useState('')
  const [reference, setReference] = useState('')
  const [checked, setChecked] = useState(false)
  const [emp, setEmp] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => setAmount(String(remaining)), [remaining])

  const openShift = (shifts.data ?? []).find((s) => s.status === 'ABIERTO')
  const register = registers.data?.find((r) => r.id === openShift?.cashRegisterId)
  const account = accountFor(method, accounts.data ?? [], register?.cashAccountId)
  const emps = (employees.data ?? []).filter((e) => e.active !== false)
  const myId = useMyEmployeeId()
  const responsible = emp || String(emps.find((e) => e.id === myId)?.id ?? openShift?.responsibleEmployeeId ?? branch.responsibleEmployeeId ?? emps[0]?.id ?? '')
  const amt = Number(amount)
  const tipN = tip ? Number(tip) : 0
  // Lo que el cliente entrega cubre el importe más la propina; el vuelto sale de ese total.
  const due = round2(amt + tipN)
  const rec = Number(received)
  const change = method === 'EFECTIVO' && received ? round2(rec - due) : 0
  // Clave del intento de cobro: se conserva si falla la red, así el reintento no cobra dos veces.
  const attempt = useRef<string | null>(null)
  // Frena el segundo clic antes de que el botón alcance a desactivarse.
  const sending = useRef(false)
  const cash = method === 'EFECTIVO'

  const problem = !account
    ? `No hay una cuenta para ${methodLabel[method]}. Créala en Gestión → Cajas y series.`
    : cash && !openShift
      ? 'Abre un turno de caja para cobrar en efectivo.'
      : !responsible
        ? 'Elige al responsable del cobro.'
        : amt <= 0 || amt > remaining + 0.001
          ? `El importe debe estar entre S/ 0.01 y ${soles(remaining)}.`
          : tipN < 0
            ? 'La propina no puede ser negativa.'
          : cash && received && rec < due
            ? 'El efectivo recibido no cubre el importe más la propina.'
            : !cash && !checked
              ? 'Confirma que verificaste el abono.'
              : null

  async function pay() {
    if (!account || sending.current) return
    sending.current = true
    setBusy(true)
    if (!attempt.current) attempt.current = opKey('pago')
    const key = attempt.current
    try {
      // Un solo paso en el servidor: si algo falla (p. ej. otro cajero cobró la misma cuenta) no queda nada registrado.
      const done = await api.post<{ payment: { amount: number } }>('/billing/collections', {
        businessId: b, branchId: br, orderBillId: bill.id, operationKey: key, paymentMethod: method,
        financialAccountId: account.id, cashShiftId: cash ? openShift?.id : null, customerId: null, amount: amt,
        tip: tipN, amountReceived: cash && received ? rec : due, changeAmount: cash && received ? Math.max(change, 0) : 0,
        externalReference: reference.trim() || null, responsibleEmployeeId: Number(responsible),
        concept: `Venta pedido #${order.number} (${methodLabel[method]})`,
      })
      attempt.current = null
      toast.success(`Cobro de ${soles(done.payment.amount)} registrado`)
      setReference('')
      setReceived('')
      setTip('')
      setChecked(false)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['bill-of'] }),
        qc.invalidateQueries({ queryKey: ['apps'] }),
        qc.invalidateQueries({ queryKey: ['movements'] }),
        qc.invalidateQueries({ queryKey: ['payments'] }),
      ])
      // En un pago parcial el formulario queda listo con el saldo: una pausa evita cobrarlo con un toque de más.
      await new Promise((r) => setTimeout(r, 800))
    } catch (e) {
      toast.error(errorMessage(e))
      for (const key of ['bill-of', 'apps', 'order', 'order-items']) qc.invalidateQueries({ queryKey: [key] })
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  return (
    <Panel title="Registrar pago">
      <div className="space-y-5">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
          {METHODS.map(({ m, icon, logo }) => (
            <button
              key={m}
              onClick={() => {
                setMethod(m)
                setChecked(false)
              }}
              aria-pressed={method === m}
              className={cx(
                'press flex flex-col items-center gap-1.5 rounded-md border-2 px-2 py-3 text-sm font-semibold',
                method === m ? 'border-cobalt bg-cobalt-50 text-cobalt' : 'border-line bg-surface text-ink-2 hover:border-cobalt/40',
              )}
            >
              <MethodMark icon={icon} logo={logo} label={methodLabel[m]} /> {methodLabel[m].replace(' (POS)', '')}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-4">
          <Field label="Importe a cobrar (S/)" hint={remaining > 0 ? `Saldo: ${soles(remaining)}. Puedes dividir el pago.` : undefined}>
            {(id) => <Input id={id} type="number" step="0.01" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className="num text-lg font-bold" />}
          </Field>
          {cash ? (
            <Field label="Recibido (S/)" hint={received ? (change >= 0 ? `Vuelto: ${soles(change)}` : 'Falta efectivo') : 'Para calcular el vuelto'}>
              {(id) => <Input id={id} type="number" step="0.01" min={0} value={received} onChange={(e) => setReceived(e.target.value)} className="num" />}
            </Field>
          ) : (
            <Field label="N.° de operación">{(id) => <Input id={id} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Opcional" />}</Field>
          )}
          <Field label="Propina (S/)" hint="Se registra aparte de la venta">
            {(id) => <Input id={id} type="number" step="0.01" min={0} value={tip} onChange={(e) => setTip(e.target.value)} className="num" />}
          </Field>
        </div>
        {cash && received && change > 0 && (
          <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between rounded-md bg-limon-bg px-4 py-3 text-limon-ink">
            <span className="font-semibold">Vuelto para el cliente</span>
            <span className="num font-display text-3xl font-black">{soles(change)}</span>
          </motion.div>
        )}
        {!cash && (
          <label className="flex items-start gap-3 rounded-md border border-line p-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-cobalt)]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>
              Verifiqué el abono de <b>{soles(due || 0)}</b> en {methodLabel[method]} ({account?.name ?? 'sin cuenta'}). Una captura sola no confirma el pago.
            </span>
          </label>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Responsable del cobro">
            {(id) => (
              <Select id={id} value={responsible} onChange={(e) => setEmp(e.target.value)}>
                {!emps.length && <option value="">Sin empleados</option>}
                {emps.map((e) => (
                  <option key={e.id} value={e.id}>
                    {employeeName(e)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex items-end">
            <Button size="lg" className="w-full" onClick={pay} loading={busy} disabled={!!problem}>
              Cobrar {soles(amt || 0)}
            </Button>
          </div>
        </div>
        {problem && <p className="text-sm text-aji-ink">{problem}</p>}
      </div>
    </Panel>
  )
}

function ReceiptForm({ bill, order, items }: { bill: Bill; order: Order; items: OrderItem[] }) {
  const { b, br, business, branch } = useScope()
  const s = useSession()
  const nav = useNavigate()
  const qc = useQueryClient()
  const series = useSeries(s.can('FACTURAR'))
  const [kind, setKind] = useState<'BOLETA' | 'FACTURA'>('BOLETA')
  const [seriesId, setSeriesId] = useState('')
  const [name, setName] = useState('')
  const [docType, setDocType] = useState('DNI')
  const [doc, setDoc] = useState('')
  const [looking, setLooking] = useState(false)
  const lookupKey = useRef('')
  const lookedUp = useRef(false)
  useEffect(() => { lookupKey.current = [b, br, docType, doc].join('/') }, [b, br, docType, doc])
  async function lookup() {
    const key = lookupKey.current
    setLooking(true)
    try {
      const buyer = await api.get<{name: string; address: string}>('/billing/document-lookup', { businessId: b, branchId: br, type: docType, number: doc })
      if (lookupKey.current === key) { setName(buyer.name); setAddress(buyer.address); lookedUp.current = true }
    } catch { toast.error('Consulta no disponible. Puedes ingresar los datos manualmente.') }
    finally { setLooking(false) }
  }
  const [address, setAddress] = useState('')
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const [closing, setClosing] = useState(false)

  function clearBuyer() {
    lookupKey.current = ''
    lookedUp.current = false
    setDoc('')
    setName('')
    setAddress('')
  }

  function changeKind(next: 'BOLETA' | 'FACTURA') {
    if (next === kind) return
    clearBuyer()
    setKind(next)
    setDocType(next === 'FACTURA' ? 'RUC' : 'DNI')
  }

  function changeDoc(value: string) {
    const next = value.trim()
    if (next === doc) return
    if (lookedUp.current) clearBuyer()
    setDoc(next)
  }

  const list = (series.data ?? []).filter((x) => x.active && x.type?.toUpperCase() === kind)
  const sid = seriesId && list.some((x) => String(x.id) === seriesId) ? seriesId : list[0] ? String(list[0].id) : ''

  const existing = useQuery({
    queryKey: ['receipt-of', b, br, bill.id],
    queryFn: async () => (await api.get<Receipt[]>('/billing/receipts', { businessId: b, branchId: br })).find((r) => r.orderBillId === bill.id && r.status !== 'ANULADO') ?? null,
    enabled: s.can('FACTURAR'),
  })
  // Si un intento anterior dejó un borrador, su serie y número ya están reservados: se termina ese mismo.
  const draft = existing.data?.status === 'BORRADOR' ? existing.data : null
  const draftSeries = draft ? (series.data ?? []).find((x) => x.id === draft.receiptSeriesId) : undefined
  useEffect(() => {
    const t = draftSeries?.type?.toUpperCase()
    if (t === 'BOLETA' || t === 'FACTURA') {
      setKind(t)
      setSeriesId(String(draftSeries!.id))
      setDocType(t === 'FACTURA' ? 'RUC' : 'DNI')
    }
  }, [draftSeries?.id])

  const needsId = kind === 'BOLETA' && Number(bill.total) > BOLETA_ID_THRESHOLD
  const invalid =
    kind === 'FACTURA'
      ? !name.trim()
        ? 'La factura necesita la razón social del cliente.'
        : !isValidRuc(doc)
          ? 'El RUC no es válido: revisa los 11 dígitos (empieza con 10 o 20).'
          : null
      : needsId && (!name.trim() || !doc.trim())
        ? `La boleta supera S/ ${BOLETA_ID_THRESHOLD}: SUNAT exige nombre y documento del cliente.`
        : doc && docType === 'DNI' && !isValidDni(doc)
          ? 'El DNI tiene 8 dígitos.'
          : doc && docType === 'RUC' && !isValidRuc(doc)
            ? 'El RUC no es válido.'
            : doc && (docType === 'CE' || docType === 'Pasaporte') && !isValidForeignId(doc)
              ? 'El documento debe tener entre 6 y 12 letras o números.'
              : null

  async function closeOrder() {
    if (order.status !== 'ENTREGADO') return false
    await api.put(`/orders/${order.id}/close`, undefined, { businessId: b, branchId: br })
    return true
  }

  async function emit() {
    if (sending.current) return
    sending.current = true
    setBusy(true)
    try {
      let r = existing.data
      if (!r) r = await api.post<Receipt>('/billing/receipts', { businessId: b, branchId: br, receiptSeriesId: Number(sid), orderBillId: bill.id, customerId: null, currencyCode: business.currencyCode || 'PEN' })
      if (r.status === 'BORRADOR') {
        const have = await api.get<ReceiptItem[]>(`/billing/receipts/${r.id}/items`, { businessId: b, branchId: br })
        if (!have.length) {
          const billItems = await api.get<BillItem[]>(`/billing/bills/${bill.id}/items`, { businessId: b, branchId: br })
          for (const bi of billItems) {
            const it = items.find((x) => x.id === bi.orderItemId)
            if (!it) continue
            await api.post('/billing/receipt-items', {
              businessId: b, branchId: br, salesReceiptId: r.id, orderBillItemId: bi.id, description: it.description, unit: 'NIU',
              quantity: bi.quantity, unitValue: it.unitPrice, subtotal: it.subtotal, discount: round2(Number(it.subtotal) + Number(it.tax) - Number(it.total)),
              tax: it.tax, total: it.total, taxRate: null, taxTreatmentCode: null,
            })
          }
        }
        await ensure(() => api.get(`/billing/receipts/${r!.id}/issuer`, { businessId: b, branchId: br }), () =>
          api.post('/billing/receipt-issuers', {
            businessId: b, branchId: br, salesReceiptId: r!.id, legalName: business.legalName || business.name, ruc: business.ruc || '',
            address: [branch.address, branch.district].filter(Boolean).join(', ') || null, ubigeoCode: branch.ubigeoCode ?? null,
          }),
        )
        // Se envía siempre: si un intento anterior fue rechazado, el borrador se corrige con lo que hay en pantalla.
        await api.post('/billing/receipt-customers', {
          businessId: b, branchId: br, salesReceiptId: r.id, customerName: name.trim() || 'CLIENTE VARIOS',
          documentType: doc ? (kind === 'FACTURA' ? 'RUC' : docType) : null, documentNumber: doc || null, address: address.trim() || null,
        })
        r = await api.put<Receipt>(`/billing/receipts/${r.id}/issue-local`, undefined, { businessId: b, branchId: br })
      }
      toast.success('Comprobante emitido')
      qc.invalidateQueries({ queryKey: ['receipts'] })
      qc.invalidateQueries({ queryKey: ['orders'] })
      qc.invalidateQueries({ queryKey: ['tables'] })
      nav(`/comprobantes/${r.id}`)
    } catch (e) {
      toast.error(errorMessage(e))
      existing.refetch()
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  if (!s.can('FACTURAR')) {
    return (
      <Panel title="Cuenta pagada">
        <p className="text-sm text-ink-2">El cobro está completo. Un usuario con permiso de facturación debe emitir el comprobante.</p>
      </Panel>
    )
  }

  if (existing.data && existing.data.status !== 'BORRADOR') {
    return (
      <Panel title="Comprobante emitido">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone="limon" dot>
            Emitido
          </Badge>
          <Button icon={<FileCheck2 className="size-4" />} onClick={() => nav(`/comprobantes/${existing.data!.id}`)}>
            Ver comprobante
          </Button>
          {order.status === 'ENTREGADO' && (
            <Button
              variant="secondary"
              loading={closing}
              onClick={async () => {
                setClosing(true)
                try {
                  await closeOrder()
                  toast.success('Pedido cerrado')
                  qc.invalidateQueries({ queryKey: ['order'] })
                  qc.invalidateQueries({ queryKey: ['orders'] })
                } catch (e) {
                  toast.error(errorMessage(e))
                } finally {
                  setClosing(false)
                }
              }}
            >
              Cerrar pedido
            </Button>
          )}
        </div>
      </Panel>
    )
  }

  return (
    <Panel title="Emitir comprobante">
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-md bg-limon-bg px-4 py-3 text-limon-ink">
          <Check className="size-5" /> <span className="font-semibold">Cuenta pagada. Emite el comprobante para terminar la venta.</span>
        </div>
        {draftSeries ? (
          <p className="text-sm text-ink-2">
            Hay un intento anterior sin terminar: se completará la {kind.toLowerCase()} {draftSeries.series}-{String(draft!.number).padStart(8, '0')} con los datos que corrijas abajo.
          </p>
        ) : (
          <Segmented value={kind} onChange={changeKind} options={[{ value: 'BOLETA', label: 'Boleta' }, { value: 'FACTURA', label: 'Factura' }]} />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Serie">
            {(id) => (
              <Select id={id} value={sid} disabled={!!draftSeries} onChange={(e) => setSeriesId(e.target.value)}>
                {!list.length && <option value="">Sin series de {kind.toLowerCase()}</option>}
                {list.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.series} · siguiente {String((x.lastNumber ?? 0) + 1).padStart(8, '0')}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {kind === 'BOLETA' ? (
            <div className="grid grid-cols-[110px_1fr] gap-2">
              <Field label="Documento">
                {(id) => (
                  <Select id={id} value={docType} onChange={(e) => { clearBuyer(); setDocType(e.target.value) }}>
                    <option>DNI</option>
                    <option>CE</option>
                    <option>Pasaporte</option>
                  </Select>
                )}
              </Field>
              <Field label={needsId ? 'Número (obligatorio)' : 'Número (opcional)'} hint={needsId ? `Boleta mayor a S/ ${BOLETA_ID_THRESHOLD}` : undefined}>{(id) => <Input id={id} value={doc} onChange={(e) => changeDoc(e.target.value)} inputMode={docType === 'DNI' ? 'numeric' : 'text'} maxLength={docType === 'DNI' ? 8 : 12} />}</Field>
            </div>
          ) : (
            <Field label="RUC">{(id) => <Input id={id} value={doc} onChange={(e) => changeDoc(e.target.value)} inputMode="numeric" maxLength={11} />}</Field>
          )}
           {['DNI', 'RUC'].includes(docType) && <Button variant="secondary" loading={looking} disabled={looking || !(docType === 'RUC' ? isValidRuc(doc) : isValidDni(doc))} onClick={lookup}>Consultar {docType}</Button>}
          <Field label={kind === 'FACTURA' ? 'Razón social' : 'Nombre del cliente'} hint={kind === 'BOLETA' ? (needsId ? 'Obligatorio en boletas mayores a S/ 700' : 'Vacío = CLIENTE VARIOS') : undefined}>
            {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Field label="Dirección (opcional)">{(id) => <Input id={id} value={address} onChange={(e) => setAddress(e.target.value)} />}</Field>
        </div>
        <p className="text-xs text-ink-3">
          Los datos del cliente son opcionales en boleta y solo se usan para emitir el comprobante (Ley N.° 29733).
        </p>
        {!business.ruc && <p className="text-sm text-aji-ink">El negocio no tiene RUC registrado; el comprobante saldrá sin RUC del emisor.</p>}
        {invalid && <p className="text-sm text-aji-ink">{invalid}</p>}
        <Button size="lg" icon={<FileCheck2 className="size-4.5" />} onClick={emit} loading={busy} disabled={!sid || !!invalid}>
          Emitir {kind === 'BOLETA' ? 'boleta' : 'factura'}
        </Button>
      </div>
    </Panel>
  )
}

async function ensure(read: () => Promise<unknown>, create: () => Promise<unknown>) {
  try {
    await read()
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) await create()
    else throw e
  }
}
