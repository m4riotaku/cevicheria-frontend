import { useMemo } from 'react'
import { inRange, type DateRange } from '../components/Filters'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Plus } from 'lucide-react'
import { useOrders, useReceipts, useShifts, useTables } from '../lib/queries'
import { useScope, useSession } from '../lib/session'
import { greeting, phraseOfDay, WaveRule } from '../components/Sea'
import type { Order } from '../lib/types'
import { Button, cx, OrderTag, Spinner } from '../components/ui'
import { channelLabel, soles } from '../lib/format'
import SetupGuide from '../components/SetupGuide'

const RELAY: { title: string; status: Order['status'][]; tone: 'aji' | 'cian' | 'limon' | 'cobalt'; hint: string }[] = [
  { title: 'Por enviar', status: ['SOLICITADO', 'ABIERTO'], tone: 'aji', hint: 'Tomados, falta enviar a cocina' },
  { title: 'En cocina', status: ['CONFIRMADO', 'PREPARANDO'], tone: 'cian', hint: 'Barra fría y cocina trabajando' },
  { title: 'Listos', status: ['LISTO'], tone: 'limon', hint: 'Esperan al mozo o al repartidor' },
  { title: 'Por cobrar', status: ['ENTREGADO'], tone: 'cobalt', hint: 'Servidos, falta cobrar' },
]

const TODAY: DateRange = { preset: 'hoy', from: '', to: '' }
const YESTERDAY: DateRange = { preset: 'ayer', from: '', to: '' }

export default function Resumen() {
  const nav = useNavigate()
  const { business, branch } = useScope()
  const { user } = useSession()
  const orders = useOrders({ live: true })
  const tables = useTables(true)
  const receipts = useReceipts()
  const shifts = useShifts()

  const valid = (receipts.data ?? []).filter((r) => r.status !== 'BORRADOR' && r.status !== 'ANULADO')
  const hasDates = valid.some((r) => r.recordDate)
  const issued = hasDates ? valid.filter((r) => inRange(r.recordDate, TODAY)) : valid
  const sales = issued.reduce((t, r) => t + Number(r.total), 0)
  const yesterday = hasDates ? valid.filter((r) => inRange(r.recordDate, YESTERDAY)).reduce((t, r) => t + Number(r.total), 0) : null
  const inCourse = (orders.data ?? []).filter((o) => RELAY.some((c) => c.status.includes(o.status)))
  const activeTables = (tables.data ?? []).filter((t) => t.status !== 'INACTIVA')
  const busy = activeTables.filter((t) => t.status === 'OCUPADA').length
  const openShift = (shifts.data ?? []).find((s) => s.status === 'ABIERTO')

  const columns = useMemo(() => RELAY.map((c) => ({ ...c, list: (orders.data ?? []).filter((o) => c.status.includes(o.status)).sort((a, b) => a.id - b.id) })), [orders.data])
  const tableNo = (id: number | null) => tables.data?.find((t) => t.id === id)?.number

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-5xl leading-none font-black uppercase">{business.name}</h1>
          <WaveRule className="mt-2" />
          <p className="mt-2 text-ink-2">
            {greeting()}{user?.userName ? `, ${user.userName.split(' ')[0]}` : ''}. {phraseOfDay()} <span className="text-ink-3">· {branch.name}</span>
          </p>
        </div>
        <Button size="lg" variant="signal" icon={<Plus className="size-5" />} onClick={() => nav('/salon')}>
          Nuevo pedido
        </Button>
      </div>

      <SetupGuide />

      {/* Franja de cifras: una sola banda, no tarjetas sueltas */}
      <section className="mb-8 grid grid-cols-2 overflow-hidden rounded-lg bg-abyss text-white xl:grid-cols-4">
        <Figure
          label={hasDates ? 'Ventas de hoy' : 'Ventas emitidas'}
          value={soles(sales)}
          sub={`${issued.length} ${issued.length === 1 ? 'comprobante' : 'comprobantes'}${yesterday != null ? ` · ayer ${soles(yesterday)}` : ''}`}
          accent
        />
        <Figure label="Pedidos en curso" value={String(inCourse.length)} sub={`${columns[3].list.length} por cobrar`} />
        <Figure label="Mesas ocupadas" value={`${busy}/${activeTables.length}`} sub={activeTables.length ? `${activeTables.length - busy} libres` : 'Sin mesas'} />
        <Figure label="Caja" value={openShift ? 'Abierta' : 'Cerrada'} sub={openShift ? `Fondo ${soles(openShift.openingFund)}` : 'Abre turno para efectivo'} last />
      </section>

      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-bold">Recorrido de los pedidos</h2>
        <button onClick={() => nav('/pedidos')} className="inline-flex items-center gap-1 text-sm font-semibold text-cobalt hover:underline">
          Ver todos <ArrowRight className="size-4" />
        </button>
      </div>
      {orders.isLoading ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((c) => (
            <section key={c.title} className="flex min-h-[220px] flex-col rounded-lg border border-line bg-surface">
              <header className="border-b border-line-2 px-4 py-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">{c.title}</h3>
                  <span className="num font-display text-3xl leading-none font-black">{c.list.length}</span>
                </div>
                <p className="text-xs text-ink-3">{c.hint}</p>
              </header>
              <ul className="flex-1 space-y-2 p-3">
                {c.list.slice(0, 6).map((o, i) => (
                  <motion.li key={o.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03, duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
                    <button
                      onClick={() => nav(c.tone === 'cobalt' ? `/caja/cobrar/${o.id}` : `/pedidos/${o.id}`)}
                      className="press flex w-full items-center gap-3 rounded-md border border-line-2 px-3 py-2 text-left hover:border-cobalt/50 hover:bg-cobalt-50"
                    >
                      <OrderTag number={o.number} tone={c.tone} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink-2">
                        {o.salesChannel === 'MESA' ? `Mesa ${tableNo(o.tableId) ?? ''}` : channelLabel[o.salesChannel]}
                      </span>
                      <span className="num text-sm font-semibold">{soles(o.total)}</span>
                    </button>
                  </motion.li>
                ))}
                {c.list.length > 6 && <li className="px-1 text-xs text-ink-3">y {c.list.length - 6} más</li>}
                {!c.list.length && <li className="px-1 py-6 text-center text-sm text-ink-3">Nada aquí</li>}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}

function Figure({ label, value, sub, accent, last }: { label: string; value: string; sub: string; accent?: boolean; last?: boolean }) {
  return (
    <div className={cx('px-4 py-4 sm:px-6 sm:py-5', 'border-white/10 [&:nth-child(odd)]:border-r xl:border-r', !last && 'border-b xl:border-b-0', last && 'xl:border-r-0')}>
      <p className="text-sm font-semibold text-white/60">{label}</p>
      <p className={cx('num mt-1 font-display text-4xl leading-none font-black sm:text-5xl', accent && 'text-celeste')}>{value}</p>
      <p className="mt-2 text-sm text-white/60">{sub}</p>
    </div>
  )
}
