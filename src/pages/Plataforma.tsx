import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, KeyRound, LogOut, Plus, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { api, errorMessage } from '../lib/api'
import { PERMISSIONS, useSession } from '../lib/session'
import { useAction } from '../lib/queries'
import type { Branch, Business, CatalogEntry, UserBusiness } from '../lib/types'
import { Badge, Button, Empty, ErrorNote, PageHeader, Panel, Spinner, Table } from '../components/ui'
import CreateBusiness from '../components/CreateBusiness'
import Logo from '../components/Logo'
import { SeaBand } from '../components/Sea'

const PERM_DESC: Record<string, string> = {
  PEDIDOS: 'Registrar y entregar pedidos', MESAS: 'Gestionar mesas', COMANDAS: 'Ver comandas de cocina', PREPARACION: 'Marcar preparación',
  COBRAR: 'Cobrar cuentas', FACTURAR: 'Emitir comprobantes', CAJA: 'Turnos y movimientos de caja', AUTORIZAR: 'Autorizar anulaciones', CONFIGURAR: 'Configurar el local',
}

/**
 * Consola del superadministrador. Solo administra la plataforma: negocios, dueños y catálogo de permisos.
 * No da acceso a la operación (pedidos, cobros, precios) ni a ventas o datos de clientes de los negocios.
 */
export default function Plataforma() {
  const s = useSession()
  const qc = useQueryClient()
  const [creating, setCreating] = useState(false)

  const list = useQuery({
    queryKey: ['platform-businesses'],
    queryFn: async () => {
      const bs = await api.get<Business[]>('/businesses')
      return Promise.all(
        bs.map(async (b) => ({
          business: b,
          branches: await api.get<Branch[]>('/branches', { businessId: b.id }).catch(() => [] as Branch[]),
          owners: (await api.get<UserBusiness[]>(`/businesses/${b.id}/users`).catch(() => [] as UserBusiness[])).filter((m) => m.owner && m.active),
        })),
      )
    },
  })
  const catalog = useQuery({ queryKey: ['perm-catalog'], queryFn: () => api.get<CatalogEntry[]>('/security/permissions') })
  const missing = PERMISSIONS.filter((p) => !(catalog.data ?? []).some((c) => c.code === p))

  const toggle = useAction(
    (b: Business) =>
      api.put(`/businesses/${b.id}`, { name: b.name, legalName: b.legalName, ruc: b.ruc, currencyCode: b.currencyCode ?? 'PEN', businessFormat: b.businessFormat, active: !b.active }),
    { invalidate: [['platform-businesses']], success: 'Estado actualizado' },
  )

  async function seedCatalog() {
    try {
      for (const code of missing) await api.post('/security/permissions', { code, description: PERM_DESC[code] })
      toast.success('Catálogo de permisos completo')
      qc.invalidateQueries({ queryKey: ['perm-catalog'] })
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  return (
    <div className="relative isolate min-h-dvh bg-ground">
      <header className="flex h-16 items-center justify-between gap-3 bg-abyss px-5 text-white sm:px-8">
        <div className="flex items-center gap-3">
          <Logo light width={150} />
          <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-celeste sm:inline">Consola de plataforma</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-white/70 sm:inline">{s.user?.email}</span>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 hover:text-white" icon={<LogOut className="size-4" />} onClick={() => s.logout()}>
            Salir
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-5 py-8 sm:px-8">
        <PageHeader
          title="Cevicherías registradas"
          description="Como superadministrador registras negocios y a sus dueños. No operas pedidos, cobros ni precios, y no ves ventas ni datos de clientes: eso pertenece a cada cevichería."
          actions={
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Registrar cevichería
            </Button>
          }
        />

        <Panel bodyClass="p-0" className="mb-6">
          {list.isLoading ? (
            <Spinner />
          ) : list.isError ? (
            <div className="p-5">
              <ErrorNote error={list.error} />
            </div>
          ) : !(list.data ?? []).length ? (
            <Empty icon={<Building2 className="size-5" />} title="Aún no hay cevicherías" action={<Button onClick={() => setCreating(true)}>Registrar la primera</Button>} />
          ) : (
            <Table head={['Cevichería', 'RUC', 'Locales', 'Dueño', 'Estado', '']}>
              {(list.data ?? []).map(({ business: b, branches, owners }) => (
                <tr key={b.id}>
                  <td>
                    <p className="font-semibold">{b.name}</p>
                    <p className="text-xs text-ink-3">{b.legalName ?? '—'}</p>
                  </td>
                  <td className="num text-ink-2">{b.ruc ?? '—'}</td>
                  <td className="text-ink-2">{branches.map((x) => x.name).join(', ') || '—'}</td>
                  <td className="text-ink-2">{owners.map((o) => o.email).join(', ') || <span className="text-aji-ink">Sin dueño</span>}</td>
                  <td>
                    <Badge tone={b.active ? 'cian' : 'neutral'} dot>
                      {b.active ? 'Activa' : 'Suspendida'}
                    </Badge>
                  </td>
                  <td className="text-right">
                    <Button size="sm" variant="ghost" loading={toggle.isPending} onClick={() => toggle.mutate(b)}>
                      {b.active ? 'Suspender' : 'Reactivar'}
                    </Button>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Catálogo de permisos del sistema" actions={missing.length > 0 && <Button size="sm" icon={<KeyRound className="size-4" />} onClick={seedCatalog}>Registrar faltantes</Button>}>
            <p className="mb-3 text-sm text-ink-2">Los dueños arman sus roles (mozo, cajero, cocina) con estos permisos.</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {PERMISSIONS.map((p) => {
                const ok = (catalog.data ?? []).some((c) => c.code === p)
                return (
                  <li key={p} className="flex items-center justify-between gap-2 rounded-md bg-ground px-3 py-2 text-sm">
                    <span>
                      <b className="num">{p}</b>
                      <span className="block text-xs text-ink-3">{PERM_DESC[p]}</span>
                    </span>
                    <Badge tone={ok ? 'cian' : 'aji'}>{ok ? 'Registrado' : 'Falta'}</Badge>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <Panel title="Cumplimiento">
            <ul className="space-y-3 text-sm text-ink-2">
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-cobalt" />
                <span>
                  Protección de datos: Ley N.° 29733 y su Reglamento (D.S. N.° 016-2024-JUS). Cada usuario acepta la{' '}
                  <Link to="/privacidad" className="font-semibold text-cobalt hover:underline">política de privacidad</Link> y los{' '}
                  <Link to="/terminos" className="font-semibold text-cobalt hover:underline">términos</Link> en su primer ingreso.
                </span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-cobalt" />
                <span>Separación de funciones: la plataforma no opera ni ve la información de ventas de los negocios.</span>
              </li>
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-cobalt" />
                <span>Cada cevichería debe tener su Libro de Reclamaciones (físico o virtual) según el Código de Protección y Defensa del Consumidor.</span>
              </li>
            </ul>
          </Panel>
        </div>
      </main>
      <SeaBand tone="light" className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-24" />
      <CreateBusiness open={creating} onClose={() => setCreating(false)} onCreated={() => list.refetch()} />
    </div>
  )
}
