import { useState } from 'react'
import { api } from '../../lib/api'
import { useScope } from '../../lib/session'
import { useAccounts, useAction, useRegisters, useSeries } from '../../lib/queries'
import type { FinancialAccountType } from '../../lib/types'
import { Badge, Button, Field, Input, PageHeader, Panel, Select, Spinner, Table } from '../../components/ui'
import { soles } from '../../lib/format'

const TYPE_LABEL: Record<FinancialAccountType, string> = { EFECTIVO: 'Efectivo', BILLETERA: 'Yape / Plin', POS: 'POS tarjetas', BANCO: 'Banco' }

export default function ConfigCaja() {
  const { b, br } = useScope()
  const accounts = useAccounts()
  const registers = useRegisters()
  const series = useSeries()

  const [accName, setAccName] = useState('')
  const [accType, setAccType] = useState<FinancialAccountType>('BILLETERA')
  const [regName, setRegName] = useState('')
  const [regAcc, setRegAcc] = useState('')
  const [serType, setSerType] = useState('BOLETA')
  const [serCode, setSerCode] = useState('')

  const addAcc = useAction(() => api.post('/billing/accounts', { businessId: b, branchId: br, name: accName.trim(), type: accType, currencyCode: 'PEN', identifier: null, openingBalance: 0, active: true }), {
    invalidate: [['accounts']], success: 'Cuenta creada', onSuccess: () => setAccName(''),
  })
  const cashAccounts = (accounts.data ?? []).filter((a) => a.type === 'EFECTIVO' && a.active)
  const regAccId = regAcc || String(cashAccounts[0]?.id ?? '')
  const addReg = useAction(() => api.post('/billing/registers', { businessId: b, branchId: br, name: regName.trim(), cashAccountId: Number(regAccId), active: true }), {
    invalidate: [['registers']], success: 'Caja creada', onSuccess: () => setRegName(''),
  })
  const addSer = useAction(() => api.post('/billing/series', { businessId: b, branchId: br, type: serType, series: serCode.trim().toUpperCase(), active: true }), {
    invalidate: [['series']], success: 'Serie creada', onSuccess: () => setSerCode(''),
  })
  const serOk = serType === 'BOLETA' ? /^B[A-Z0-9]{3}$/i.test(serCode) : /^F[A-Z0-9]{3}$/i.test(serCode)

  return (
    <>
      <PageHeader title="Cajas y series" description="Cuentas donde entra el dinero, cajas físicas para turnos de efectivo y series de comprobantes." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title="Cuentas de cobro">
          {accounts.isLoading ? <Spinner /> : (
            <ul className="mb-4 divide-y divide-line-2">
              {(accounts.data ?? []).map((a) => (
                <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    <b>{a.name}</b>
                    <span className="block text-ink-3">{TYPE_LABEL[a.type]} · saldo inicial {soles(a.openingBalance)}</span>
                  </span>
                  <Badge tone={a.active ? 'limon' : 'neutral'}>{a.active ? 'Activa' : 'Inactiva'}</Badge>
                </li>
              ))}
            </ul>
          )}
          <div className="space-y-3 border-t border-line-2 pt-4">
            <Field label="Nombre">{(id) => <Input id={id} value={accName} onChange={(e) => setAccName(e.target.value)} placeholder="Yape del local" />}</Field>
            <Field label="Tipo">
              {(id) => (
                <Select id={id} value={accType} onChange={(e) => setAccType(e.target.value as FinancialAccountType)}>
                  {(Object.keys(TYPE_LABEL) as FinancialAccountType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                </Select>
              )}
            </Field>
            <Button className="w-full" onClick={() => addAcc.mutate(undefined)} loading={addAcc.isPending} disabled={!accName.trim()}>Agregar cuenta</Button>
          </div>
        </Panel>

        <Panel title="Cajas físicas">
          <ul className="mb-4 divide-y divide-line-2">
            {(registers.data ?? []).map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2.5 text-sm">
                <span>
                  <b>{r.name}</b>
                  <span className="block text-ink-3">{accounts.data?.find((a) => a.id === r.cashAccountId)?.name ?? 'Cuenta'}</span>
                </span>
                <Badge tone={r.active ? 'limon' : 'neutral'}>{r.active ? 'Activa' : 'Inactiva'}</Badge>
              </li>
            ))}
            {!(registers.data ?? []).length && <li className="py-3 text-sm text-ink-3">Sin cajas.</li>}
          </ul>
          <div className="space-y-3 border-t border-line-2 pt-4">
            <Field label="Nombre">{(id) => <Input id={id} value={regName} onChange={(e) => setRegName(e.target.value)} placeholder="Caja 1" />}</Field>
            <Field label="Cuenta de efectivo">
              {(id) => (
                <Select id={id} value={regAccId} onChange={(e) => setRegAcc(e.target.value)}>
                  {!cashAccounts.length && <option value="">Crea una cuenta de efectivo</option>}
                  {cashAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </Select>
              )}
            </Field>
            <Button className="w-full" onClick={() => addReg.mutate(undefined)} loading={addReg.isPending} disabled={!regName.trim() || !regAccId}>Agregar caja</Button>
          </div>
        </Panel>

        <Panel title="Series de comprobantes" bodyClass="p-0">
          <Table compact head={['Serie', 'Tipo', 'Último']}>
            {(series.data ?? []).map((x) => (
              <tr key={x.id}>
                <td className="num font-semibold">{x.series}</td>
                <td className="text-ink-2">{x.type}</td>
                <td className="num">{String(x.lastNumber ?? 0).padStart(8, '0')}</td>
              </tr>
            ))}
          </Table>
          <div className="space-y-3 border-t border-line-2 p-5">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Tipo">
                {(id) => (
                  <Select id={id} value={serType} onChange={(e) => setSerType(e.target.value)}>
                    <option value="BOLETA">Boleta</option>
                    <option value="FACTURA">Factura</option>
                  </Select>
                )}
              </Field>
              <Field label="Serie" error={serCode && !serOk ? `Formato ${serType === 'BOLETA' ? 'B001' : 'F001'}` : undefined}>
                {(id) => <Input id={id} value={serCode} onChange={(e) => setSerCode(e.target.value)} maxLength={4} placeholder={serType === 'BOLETA' ? 'B002' : 'F002'} />}
              </Field>
            </div>
            <Button className="w-full" onClick={() => addSer.mutate(undefined)} loading={addSer.isPending} disabled={!serOk}>Agregar serie</Button>
          </div>
        </Panel>
      </div>
    </>
  )
}
