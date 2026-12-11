import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Check, Wand2, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useScope, useSession } from '../../lib/session'
import { prepareBranch } from '../../lib/setup'
import { useMyEmployeeId } from '../../lib/queries'
import { isValidDni } from '../../lib/peru'
import BranchDialog from '../../components/BranchDialog'
import { BusinessTax } from '../../components/SalesTax'
import type { Branch } from '../../lib/types'
import { Badge, Button, Dialog, Field, Input, PageHeader, Panel, Spinner, Table } from '../../components/ui'

export default function Empresas() {
  const { b, br, business, branch } = useScope()
  const s = useSession()
  const [params, setParams] = useSearchParams()
  const [preparing, setPreparing] = useState(params.has('preparar'))
  const [edit, setEdit] = useState<Branch | null>(null)
  const branches = useQuery({ queryKey: ['my-branches', b], queryFn: () => api.get<Branch[]>('/branches', { businessId: b }) })

  return (
    <>
      <PageHeader
        title="Mi negocio"
        description="Datos de tu cevichería y sus locales. Para registrar otra cevichería, contacta al administrador de la plataforma."
        actions={
          <Button icon={<Wand2 className="size-4" />} onClick={() => setPreparing(true)}>
            Preparar este local
          </Button>
        }
      />
      <Panel title="Cevichería" className="mb-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-4">
          <Item label="Nombre comercial" value={business.name} />
          <Item label="Razón social" value={business.legalName ?? '—'} />
          <Item label="RUC" value={business.ruc ?? '—'} />
          <Item label="Local actual" value={`${branch.name}${branch.district ? ` · ${branch.district}` : ''}`} />
        </dl>
      </Panel>
      <Panel title="IGV de tus ventas" className="mb-6">
        <BusinessTax businessId={b} />
      </Panel>
      <Panel title="Locales" bodyClass="p-0">
        {branches.isLoading ? (
          <Spinner />
        ) : (
          <Table head={['Local', 'Dirección', 'Canales', 'Estado', '']}>
            {(branches.data ?? []).map((x) => (
              <tr key={x.id} className={x.id === br ? 'bg-cobalt-50/60' : ''}>
                <td className="font-semibold">
                  <span className="flex items-center gap-2">
                    <Building2 className="size-4 text-cobalt" /> {x.name}
                  </span>
                </td>
                <td className="text-ink-2">{[x.address, x.district].filter(Boolean).join(', ') || '—'}</td>
                <td className="text-ink-2">{[x.dineInEnabled && 'Mesa', x.takeoutEnabled && 'Llevar', x.deliveryEnabled && 'Delivery'].filter(Boolean).join(' · ')}</td>
                <td>
                  <Badge tone={x.active ? 'cian' : 'neutral'}>{x.active ? 'Activo' : 'Inactivo'}</Badge>
                </td>
                <td className="text-right">
                  <Button size="sm" variant="ghost" onClick={() => setEdit(x)}>Editar</Button>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <BranchDialog businessId={b} branch={edit} onClose={() => setEdit(null)} onSaved={(x) => x.id === br && s.setScope({ business, branch: x })} />
      <PrepareDialog open={preparing} onClose={() => { setPreparing(false); setParams({}, { replace: true }) }} b={b} br={br} />
    </>
  )
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-ink-3">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  )
}

function PrepareDialog({ open, onClose, b, br }: { open: boolean; onClose: () => void; b: number; br: number }) {
  const { user } = useSession()
  const qc = useQueryClient()
  const linked = useMyEmployeeId() !== null
  const [p, setP] = useState({ firstNames: '', lastNames: '', dni: '' })
  const ready = linked || (!!p.firstNames.trim() && !!p.lastNames.trim() && isValidDni(p.dni))
  const [log, setLog] = useState<{ step: string; ok: boolean; detail?: string }[]>([])
  const [busy, setBusy] = useState(false)
  async function run() {
    if (!user) return
    setBusy(true)
    setLog([])
    await prepareBranch(b, br, user, linked ? null : p, (step, ok, detail) => setLog((l) => [...l, { step, ok, detail }]))
    setBusy(false)
    qc.invalidateQueries()
  }
  return (
    <Dialog
      open={open}
      onClose={() => !busy && (setLog([]), onClose())}
      title="Preparar este local para vender"
      footer={
        log.length && !busy ? (
          <Button onClick={() => (setLog([]), onClose())}>Listo</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button>
            <Button onClick={run} loading={busy} disabled={!ready}>Preparar</Button>
          </>
        )
      }
    >
      {log.length ? (
        <ul className="max-h-[50vh] space-y-1 overflow-y-auto text-sm">
          {log.map((l, i) => (
            <li key={i} className="flex gap-2">
              {l.ok ? <Check className="size-4 text-limon-ink" /> : <X className="size-4 text-chicha-ink" />}
              <span>
                {l.step}
                {l.detail && <span className="block text-chicha-ink">{l.detail}</span>}
              </span>
            </li>
          ))}
          {busy && <li className="text-ink-3">Trabajando…</li>}
        </ul>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-ink-2">
            Crea lo que falte: almacén, áreas de cocina, 8 mesas, cuentas de efectivo, Yape y POS, Caja 1 y series de boletas y facturas. Lo que ya existe se respeta.
          </p>
          {!linked && (
            <div className="grid gap-4 sm:grid-cols-2">
              <p className="text-sm font-semibold sm:col-span-2">Tus datos, para que tus ventas y cobros queden a tu nombre</p>
              <Field label="Nombres">{(id) => <Input id={id} value={p.firstNames} maxLength={100} onChange={(e) => setP({ ...p, firstNames: e.target.value })} />}</Field>
              <Field label="Apellidos">{(id) => <Input id={id} value={p.lastNames} maxLength={100} onChange={(e) => setP({ ...p, lastNames: e.target.value })} />}</Field>
              <Field label="DNI" error={p.dni && !isValidDni(p.dni) ? 'El DNI tiene 8 dígitos.' : undefined}>{(id) => <Input id={id} value={p.dni} inputMode="numeric" maxLength={8} onChange={(e) => setP({ ...p, dni: e.target.value.trim() })} />}</Field>
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}
