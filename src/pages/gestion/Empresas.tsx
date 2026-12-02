import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Building2, Check, Plus, Wand2, X } from 'lucide-react'
import { api } from '../../lib/api'
import { useScope, useSession } from '../../lib/session'
import { prepareBranch } from '../../lib/setup'
import type { Branch, Business } from '../../lib/types'
import { Badge, Button, Dialog, PageHeader, Panel, Spinner, Table } from '../../components/ui'
import CreateBusiness from '../../components/CreateBusiness'

export default function Empresas() {
  const s = useSession()
  const { b, br, business, branch } = useScope()
  const [creating, setCreating] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const list = useQuery({
    queryKey: ['businesses-admin'],
    queryFn: async () => {
      const bs = await api.get<Business[]>('/businesses')
      return Promise.all(bs.map(async (x) => ({ business: x, branches: await api.get<Branch[]>('/branches', { businessId: x.id }).catch(() => [] as Branch[]) })))
    },
    enabled: s.isSuperAdmin,
  })

  return (
    <>
      <PageHeader
        title="Empresas y locales"
        description="Cada cevichería maneja sus propios datos y puede tener uno o varios locales."
        actions={
          <>
            <Button variant="secondary" icon={<Wand2 className="size-4" />} onClick={() => setPreparing(true)}>
              Preparar este local
            </Button>
            {s.isSuperAdmin && (
              <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
                Nueva cevichería
              </Button>
            )}
          </>
        }
      />
      <Panel title="Negocio actual" className="mb-6">
        <dl className="grid gap-4 text-sm sm:grid-cols-4">
          <Item label="Nombre comercial" value={business.name} />
          <Item label="Razón social" value={business.legalName ?? '—'} />
          <Item label="RUC" value={business.ruc ?? '—'} />
          <Item label="Local" value={`${branch.name}${branch.district ? ` · ${branch.district}` : ''}`} />
        </dl>
      </Panel>
      {s.isSuperAdmin ? (
        <Panel title={`Todas las cevicherías · ${list.data?.length ?? 0}`} bodyClass="p-0">
          {list.isLoading ? (
            <Spinner />
          ) : (
            <Table head={['Cevichería', 'RUC', 'Locales', 'Estado']}>
              {(list.data ?? []).map(({ business: x, branches }) => (
                <tr key={x.id} className={x.id === b ? 'bg-cobalt-50/60' : ''}>
                  <td>
                    <span className="flex items-center gap-2 font-semibold">
                      <Building2 className="size-4 text-cobalt" /> {x.name}
                    </span>
                    <span className="text-xs text-ink-3">{x.legalName}</span>
                  </td>
                  <td className="num text-ink-2">{x.ruc ?? '—'}</td>
                  <td className="text-ink-2">{branches.map((y) => y.name).join(', ') || '—'}</td>
                  <td>
                    <Badge tone={x.active ? 'limon' : 'neutral'}>{x.active ? 'Activa' : 'Inactiva'}</Badge>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      ) : (
        <p className="text-sm text-ink-3">Solo un superadministrador puede registrar nuevas cevicherías.</p>
      )}
      <CreateBusiness open={creating} onClose={() => setCreating(false)} onCreated={() => list.refetch()} />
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
