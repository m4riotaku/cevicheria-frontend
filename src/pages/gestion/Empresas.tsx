import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Building2, Check, Wand2, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useScope, useSession } from '../../lib/session'
import { prepareBranch } from '../../lib/setup'
import type { Branch } from '../../lib/types'
import { Badge, Button, Dialog, PageHeader, Panel, Spinner, Table } from '../../components/ui'

export default function Empresas() {
  const { b, br, business, branch } = useScope()
  const [preparing, setPreparing] = useState(false)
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
      <Panel title="Locales" bodyClass="p-0">
        {branches.isLoading ? (
          <Spinner />
        ) : (
          <Table head={['Local', 'Dirección', 'Canales', 'Estado']}>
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
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <PrepareDialog open={preparing} onClose={() => setPreparing(false)} b={b} br={br} />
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
  const [log, setLog] = useState<{ step: string; ok: boolean; detail?: string }[]>([])
  const [busy, setBusy] = useState(false)
  async function run() {
    if (!user) return
    setBusy(true)
    setLog([])
    await prepareBranch(b, br, user, (step, ok, detail) => setLog((l) => [...l, { step, ok, detail }]))
    setBusy(false)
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
            <Button onClick={run} loading={busy}>Preparar</Button>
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
        <p className="text-sm text-ink-2">
          Te vincula como responsable y crea lo que falte: almacén, áreas, 8 mesas, cuentas de efectivo, Yape y POS, Caja 1 y series B001 y F001. Si algo ya existe, se marca con error y se continúa.
        </p>
      )}
    </Dialog>
  )
}
