import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Lock, Unlock, Wallet } from 'lucide-react'
import { api } from '../lib/api'
import { useScope, useSession } from '../lib/session'
import { useAccounts, useAction, useEmployees, useMyEmployeeId, useOrders, useRegisters, useShifts, useTables } from '../lib/queries'
import type { Bill, CashMovement, Shift } from '../lib/types'
import { Badge, Button, Dialog, Empty, ErrorNote, Field, Input, OrderTag, PageHeader, Panel, Select, Spinner, Table, Textarea } from '../components/ui'
import { channelLabel, dateTime, orderStatusLabel, soles } from '../lib/format'
import { employeeName } from '../components/NewOrder'
import { DateFilter, FilterBar, FilterSelect, formatDateTime, inRange, matches, Pager, SearchInput, useDateRange, usePaged } from '../components/Filters'

export default function Caja() {
  const s = useSession()
  const { b, br } = useScope()
  const nav = useNavigate()
  const canCash = s.can('CAJA')
  const shifts = useShifts(canCash)
  const registers = useRegisters(canCash)
  const accounts = useAccounts(canCash)
  const orders = useOrders({ live: true })
  const movements = useQuery({
    queryKey: ['movements', b, br],
    queryFn: () => api.get<CashMovement[]>('/billing/movements', { businessId: b, branchId: br }),
    enabled: canCash,
    refetchInterval: 10_000,
  })
  const tables = useTables()
  const bills = useQuery({
    queryKey: ['bills', b, br],
    queryFn: () => api.get<Bill[]>('/billing/bills', { businessId: b, branchId: br }),
    enabled: s.can('COBRAR'),
    refetchInterval: 10_000,
  })
  // Ya cobrados que siguen abiertos (falta entregar o emitir el comprobante): no se vuelven a sumar como deuda.
  const paidOrders = useMemo(() => new Set((bills.data ?? []).filter((x) => x.status === 'PAGADA').map((x) => x.orderId)), [bills.data])
  const [openDlg, setOpenDlg] = useState(false)
  const [closeShift, setCloseShift] = useState<Shift | null>(null)

  const open = (shifts.data ?? []).filter((x) => x.status === 'ABIERTO')
  const toCharge = useMemo(
    () => (orders.data ?? []).filter((o) => ['CONFIRMADO', 'PREPARANDO', 'LISTO', 'ENTREGADO'].includes(o.status)).sort((a, b) => (a.status === 'ENTREGADO' ? -1 : 1) - (b.status === 'ENTREGADO' ? -1 : 1) || a.id - b.id),
    [orders.data],
  )
  const dueNow = toCharge.filter((o) => o.status === 'ENTREGADO' && !paidOrders.has(o.id))
  const regName = (id: number) => registers.data?.find((r) => r.id === id)?.name ?? `Caja ${id}`
  const accName = (id: number) => accounts.data?.find((a) => a.id === id)?.name ?? `Cuenta ${id}`
  const [mq, setMq] = useState('')
  const [mType, setMType] = useState<'todos' | 'INGRESO' | 'EGRESO'>('todos')
  const [mRange, setMRange] = useDateRange('hoy')
  const movesHaveDates = (movements.data ?? []).some((m) => m.recordDate)
  const moves = [...(movements.data ?? [])]
    .reverse()
    .filter((m) => mType === 'todos' || m.type.toUpperCase() === mType)
    .filter((m) => !movesHaveDates || inRange(m.recordDate, mRange))
    .filter((m) => matches(mq, m.concept, accName(m.financialAccountId), Number(m.amount).toFixed(2)))
  const movesPaged = usePaged(moves, 15, `${mq}|${mType}|${JSON.stringify(mRange)}`)
  const shiftsPaged = usePaged([...(shifts.data ?? [])].reverse(), 10)

  return (
    <>
      <PageHeader
        title="Caja"
        description="Abre el turno, cobra los pedidos y cierra con arqueo."
        actions={
          canCash &&
          (open.length ? (
            <Button variant="danger" icon={<Lock className="size-4" />} onClick={() => setCloseShift(open[0])}>
              Cerrar turno
            </Button>
          ) : (
            <Button icon={<Unlock className="size-4" />} onClick={() => setOpenDlg(true)}>
              Abrir turno
            </Button>
          ))
        }
      />

      {canCash && (
        <div className="mb-6 grid gap-4 lg:grid-cols-3">
          {shifts.isLoading ? (
            <Spinner />
          ) : open.length ? (
            open.map((sh) => {
              // Solo el efectivo de la gaveta: movimientos del turno en la cuenta de efectivo de esa caja.
              const cashAccount = registers.data?.find((r) => r.id === sh.cashRegisterId)?.cashAccountId
              const cash = (movements.data ?? []).filter((m) => m.cashShiftId === sh.id && m.financialAccountId === cashAccount)
              const inflow = cash.filter((m) => m.type.toUpperCase().startsWith('IN')).reduce((t, m) => t + Number(m.amount), 0)
              const out = cash.filter((m) => m.type.toUpperCase() === 'EGRESO').reduce((t, m) => t + Number(m.amount), 0)
              return (
                <div key={sh.id} className="rounded-lg bg-abyss p-5 text-white lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{regName(sh.cashRegisterId)} · turno abierto</p>
                    <Badge tone="limon" dot>
                      Abierto {dateTime(sh.openedAt)}
                    </Badge>
                  </div>
                  <div className="mt-5 grid grid-cols-3 gap-4">
                    <Metric label="Fondo inicial" value={soles(sh.openingFund)} />
                    <Metric label="Ingresos en efectivo" value={soles(inflow)} />
                    <Metric label="Efectivo esperado" value={soles(sh.expectedCash != null ? Number(sh.expectedCash) : Number(sh.openingFund) + inflow - out)} accent />
                  </div>
                </div>
              )
            })
          ) : (
            <div className="rounded-lg border border-dashed border-cobalt/40 bg-cobalt-50 p-5 lg:col-span-2">
              <p className="font-semibold">No hay turno abierto</p>
              <p className="mt-1 text-sm text-ink-2">Los cobros en efectivo necesitan un turno abierto. Yape, Plin y tarjeta se pueden cobrar sin turno.</p>
            </div>
          )}
          <div className="rounded-lg border border-line bg-surface p-5">
            <p className="text-sm font-semibold text-ink-2">Por cobrar ahora</p>
            <p className="num mt-1 font-display text-5xl font-black">{soles(dueNow.reduce((t, o) => t + Number(o.total), 0))}</p>
            <p className="mt-1 text-sm text-ink-3">{dueNow.length} {dueNow.length === 1 ? 'pedido entregado' : 'pedidos entregados'}</p>
          </div>
        </div>
      )}

      <Panel title="Pedidos para cobrar" bodyClass="p-0">
        {orders.isLoading ? (
          <Spinner />
        ) : !toCharge.length ? (
          <Empty icon={<Wallet className="size-5" />} title="Nada por cobrar">Los pedidos confirmados aparecerán aquí.</Empty>
        ) : (
          <Table head={['Pedido', 'Canal', 'Estado', 'Total', '']}>
            {toCharge.map((o) => (
              <tr key={o.id}>
                <td>
                  <OrderTag number={o.number} size="sm" tone={o.status === 'ENTREGADO' ? 'aji' : 'cian'} />
                </td>
                <td className="text-ink-2">
                  {o.salesChannel === 'MESA' ? `Mesa ${tables.data?.find((t) => t.id === o.tableId)?.number ?? ''}` : channelLabel[o.salesChannel]}
                  {o.contactName && <span className="block max-w-[220px] truncate text-xs text-ink-3">{o.contactName}</span>}
                </td>
                <td>
                  <Badge tone={o.status === 'ENTREGADO' ? 'aji' : 'cian'}>{orderStatusLabel[o.status]}</Badge>
                  {paidOrders.has(o.id) && <Badge tone="limon" className="ml-1.5">Pagado</Badge>}
                </td>
                <td className="num font-semibold">{soles(o.total)}</td>
                <td className="text-right">
                  {s.can('COBRAR') && (
                    <Button size="sm" variant={o.status === 'ENTREGADO' && !paidOrders.has(o.id) ? 'primary' : 'secondary'} onClick={() => nav(`/caja/cobrar/${o.id}`)}>
                      {paidOrders.has(o.id) ? 'Comprobante' : 'Cobrar'}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      {canCash && (
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <Panel title="Movimientos del local" bodyClass="p-0">
            {movements.isError ? (
              <div className="p-5">
                <ErrorNote error={movements.error} />
              </div>
            ) : !(movements.data ?? []).length ? (
              <Empty title="Sin movimientos todavía" />
            ) : (
              <>
              <FilterBar className="mb-0 border-b border-line p-3">
                <SearchInput value={mq} onChange={setMq} placeholder="Concepto, cuenta o monto" />
                <FilterSelect label="Tipo" value={mType} onChange={setMType} options={[
                  { value: 'todos', label: 'Ingresos y egresos' },
                  { value: 'INGRESO', label: 'Solo ingresos' },
                  { value: 'EGRESO', label: 'Solo egresos' },
                ]} />
                {movesHaveDates && <DateFilter value={mRange} onChange={setMRange} presets={['hoy', 'ayer', '7d', '30d', 'todo', 'rango']} />}
              </FilterBar>
              {!moves.length ? (
                <Empty title="Ningún movimiento coincide" />
              ) : (
              <Table head={movesHaveDates ? ['Hora', 'Concepto', 'Cuenta', 'Tipo', 'Importe'] : ['Concepto', 'Cuenta', 'Tipo', 'Importe']}>
                {movesPaged.slice.map((m) => (
                  <tr key={m.id}>
                    {movesHaveDates && <td className="num whitespace-nowrap text-ink-2">{formatDateTime(m.recordDate)}</td>}
                    <td className="max-w-[220px] truncate">{m.concept}</td>
                    <td className="text-ink-2">{accName(m.financialAccountId)}</td>
                    <td>
                      <Badge tone={m.type.toUpperCase() === 'EGRESO' ? 'chicha' : 'limon'}>{m.type}</Badge>
                    </td>
                    <td className="num font-semibold">{soles(m.amount)}</td>
                  </tr>
                ))}
              </Table>
              )}
              <Pager {...movesPaged} />
              </>
            )}
          </Panel>
          <Panel title="Turnos" bodyClass="p-0">
            {!(shifts.data ?? []).length ? (
              <Empty title="Aún no hay turnos" />
            ) : (
              <Table head={['Caja', 'Apertura', 'Esperado', 'Contado', 'Diferencia']}>
                {shiftsPaged.slice.map((sh) => (
                  <tr key={sh.id}>
                    <td>{regName(sh.cashRegisterId)}</td>
                    <td className="text-ink-2">{dateTime(sh.openedAt)}</td>
                    <td className="num">{sh.expectedCash != null ? soles(sh.expectedCash) : '—'}</td>
                    <td className="num">{sh.countedCash != null ? soles(sh.countedCash) : '—'}</td>
                    <td className="num">
                      {sh.status === 'ABIERTO' ? (
                        <Badge tone="limon">Abierto</Badge>
                      ) : (
                        <span className={Number(sh.difference) === 0 ? 'text-limon-ink' : 'font-semibold text-chicha-ink'}>{soles(sh.difference)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            )}
            <Pager {...shiftsPaged} />
          </Panel>
        </div>
      )}

      <OpenShift open={openDlg} onClose={() => setOpenDlg(false)} />
      <CloseShift shift={closeShift} onClose={() => setCloseShift(null)} />
    </>
  )
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <p className="text-xs font-semibold text-white/60">{label}</p>
      <p className={`num mt-1 font-display text-xl font-black sm:text-3xl ${accent ? 'text-celeste' : ''}`}>{value}</p>
    </div>
  )
}

function OpenShift({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { b, br, branch } = useScope()
  const registers = useRegisters()
  const employees = useEmployees()
  const [reg, setReg] = useState('')
  const [fund, setFund] = useState('100')
  const [emp, setEmp] = useState('')
  const [notes, setNotes] = useState('')
  const regs = (registers.data ?? []).filter((r) => r.active)
  const emps = (employees.data ?? []).filter((e) => e.active !== false)
  const regId = reg || (regs[0] ? String(regs[0].id) : '')
  const myId = useMyEmployeeId()
  const empId = emp || String(emps.find((e) => e.id === myId)?.id ?? emps.find((e) => e.id === branch.responsibleEmployeeId)?.id ?? emps[0]?.id ?? '')
  const act = useAction(
    () => api.post('/billing/shifts', { businessId: b, branchId: br, cashRegisterId: Number(regId), responsibleEmployeeId: empId ? Number(empId) : null, openingFund: Number(fund), notes: notes || null }),
    { invalidate: [['shifts']], success: 'Turno abierto', onSuccess: onClose },
  )
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Abrir turno de caja"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!regId || Number(fund) < 0 || fund === ''}>
            Abrir turno
          </Button>
        </>
      }
    >
      {!regs.length ? (
        <ErrorNote>Este local no tiene cajas registradas. El administrador las crea en Gestión → Cajas y series.</ErrorNote>
      ) : (
        <div className="space-y-4">
          <Field label="Caja">
            {(id) => (
              <Select id={id} value={regId} onChange={(e) => setReg(e.target.value)}>
                {regs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Fondo inicial en efectivo (S/)">{(id) => <Input id={id} type="number" min={0} step="0.10" value={fund} onChange={(e) => setFund(e.target.value)} />}</Field>
          <Field label="Responsable">
            {(id) => (
              <Select id={id} value={empId} onChange={(e) => setEmp(e.target.value)}>
                {emps.map((e) => (
                  <option key={e.id} value={e.id}>
                    {employeeName(e)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Observaciones">{(id) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
        </div>
      )}
    </Dialog>
  )
}

function CloseShift({ shift, onClose }: { shift: Shift | null; onClose: () => void }) {
  const { b, br } = useScope()
  const [counted, setCounted] = useState('')
  const [notes, setNotes] = useState('')
  const [result, setResult] = useState<Shift | null>(null)
  const act = useAction(
    () => api.put<Shift>(`/billing/shifts/${shift!.id}/close`, { countedCash: Number(counted), notes: notes || null }, { businessId: b, branchId: br }),
    { invalidate: [['shifts'], ['movements']], onSuccess: (r) => setResult(r) },
  )
  const close = () => {
    setResult(null)
    setCounted('')
    setNotes('')
    onClose()
  }
  return (
    <Dialog
      open={!!shift}
      onClose={close}
      title={result ? 'Turno cerrado' : 'Cerrar turno con arqueo'}
      footer={
        result ? (
          <Button onClick={close}>Listo</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={close}>
              Cancelar
            </Button>
            <Button variant="dark" onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={counted === ''}>
              Cerrar turno
            </Button>
          </>
        )
      }
    >
      {result ? (
        <dl className="grid grid-cols-3 gap-4 text-center">
          <div>
            <dt className="text-xs text-ink-3">Esperado</dt>
            <dd className="num font-display text-3xl font-black">{soles(result.expectedCash)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Contado</dt>
            <dd className="num font-display text-3xl font-black">{soles(result.countedCash)}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-3">Diferencia</dt>
            <dd className={`num font-display text-3xl font-black ${Number(result.difference) === 0 ? 'text-limon-ink' : 'text-chicha-ink'}`}>{soles(result.difference)}</dd>
          </div>
        </dl>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-2">Cuenta el efectivo de la gaveta. El sistema calcula lo esperado y registra la diferencia.</p>
          <Field label="Efectivo contado (S/)">{(id) => <Input id={id} type="number" min={0} step="0.10" value={counted} onChange={(e) => setCounted(e.target.value)} autoFocus />}</Field>
          <Field label="Observaciones">{(id) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} />}</Field>
        </div>
      )}
    </Dialog>
  )
}
