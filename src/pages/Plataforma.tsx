import { useMemo, useState } from 'react'
import { isValidRuc } from '../lib/peru'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, KeyRound, LogOut, Plus, Search, ShieldCheck, UserCog, Users } from 'lucide-react'
import { toast } from 'sonner'
import { api, errorMessage } from '../lib/api'
import { PERMISSIONS, useSession } from '../lib/session'
import { useAction } from '../lib/queries'
import type { Branch, Business, CatalogEntry, UserBusiness } from '../lib/types'
import { Badge, Button, cx, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Panel, Segmented, Select, Sheet, Spinner, Table } from '../components/ui'
import CreateBusiness from '../components/CreateBusiness'
import Logo from '../components/Logo'
import { SeaBand } from '../components/Sea'

const PERM_DESC: Record<string, string> = {
  PEDIDOS: 'Registrar y entregar pedidos', MESAS: 'Gestionar mesas', COMANDAS: 'Ver comandas de cocina', PREPARACION: 'Marcar preparación',
  COBRAR: 'Cobrar cuentas', FACTURAR: 'Emitir comprobantes', CAJA: 'Turnos y movimientos de caja', AUTORIZAR: 'Autorizar anulaciones', CONFIGURAR: 'Configurar el local',
}

interface PlatformUser { id: number; userName: string; email: string; active: boolean; createAt?: string; platformRole: 'USER' | 'SUPERADMIN' }
interface Row { business: Business; branches: Branch[]; owners: UserBusiness[]; members: number }
type Tab = 'resumen' | 'negocios' | 'usuarios' | 'permisos'

/**
 * Consola del superadministrador (plano de control). Administra el ciclo de vida de las cevicherías, sus dueños,
 * las cuentas de la plataforma y el catálogo de permisos. No opera pedidos, cobros ni precios y no muestra ventas
 * ni datos de clientes de los negocios.
 */
export default function Plataforma() {
  const s = useSession()
  const [tab, setTab] = useState<Tab>('resumen')
  const [creating, setCreating] = useState(false)

  const businesses = useQuery({
    queryKey: ['platform-businesses'],
    queryFn: async (): Promise<Row[]> => {
      const bs = await api.get<Business[]>('/businesses')
      return Promise.all(
        bs.map(async (b) => {
          const [branches, members] = await Promise.all([
            api.get<Branch[]>('/branches', { businessId: b.id }).catch(() => [] as Branch[]),
            api.get<UserBusiness[]>(`/businesses/${b.id}/users`).catch(() => [] as UserBusiness[]),
          ])
          return { business: b, branches, owners: members.filter((m) => m.owner && m.active), members: members.filter((m) => m.active).length }
        }),
      )
    },
  })
  const users = useQuery({ queryKey: ['platform-users'], queryFn: () => api.get<PlatformUser[]>('/users') })

  return (
    <div className="relative isolate min-h-dvh bg-ground">
      <header className="flex h-16 items-center justify-between gap-3 bg-abyss px-4 text-white sm:px-8">
        <div className="flex items-center gap-3">
          <Logo light width={140} />
          <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-celeste sm:inline">Consola de plataforma</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-sm text-white/70 md:inline">{s.user?.email}</span>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 hover:text-white" icon={<LogOut className="size-4" />} onClick={() => s.logout()}>
            Salir
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-8">
        <PageHeader
          title="Plataforma Cevichavo"
          description="Registras y mantienes las cevicherías, sus dueños y las cuentas. No operas pedidos, cobros ni precios, y no ves ventas ni datos de clientes: eso pertenece a cada cevichería."
          actions={
            <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Registrar cevichería
            </Button>
          }
        />
        <Segmented
          className="mb-6"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'resumen', label: 'Resumen' },
            { value: 'negocios', label: `Cevicherías · ${businesses.data?.length ?? '…'}` },
            { value: 'usuarios', label: `Usuarios · ${users.data?.length ?? '…'}` },
            { value: 'permisos', label: 'Permisos y cumplimiento' },
          ]}
        />
        {tab === 'resumen' && <Summary rows={businesses.data} users={users.data} loading={businesses.isLoading || users.isLoading} onGo={setTab} />}
        {tab === 'negocios' && <BusinessesTab q={businesses} />}
        {tab === 'usuarios' && <UsersTab q={users} />}
        {tab === 'permisos' && <PermsTab />}
      </main>
      <SeaBand tone="light" className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-24" />
      <CreateBusiness
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={() => {
          businesses.refetch()
          users.refetch()
        }}
      />
    </div>
  )
}

/* ---------------- Resumen ---------------- */
function Summary({ rows, users, loading, onGo }: { rows?: Row[]; users?: PlatformUser[]; loading: boolean; onGo: (t: Tab) => void }) {
  if (loading) return <Spinner />
  const list = rows ?? []
  const active = list.filter((r) => r.business.active).length
  const branches = list.reduce((n, r) => n + r.branches.filter((b) => b.active).length, 0)
  const noOwner = list.filter((r) => !r.owners.length)
  const noBranch = list.filter((r) => !r.branches.some((b) => b.active))
  const noRuc = list.filter((r) => !r.business.ruc)
  const activeUsers = (users ?? []).filter((u) => u.active).length
  const admins = (users ?? []).filter((u) => u.platformRole === 'SUPERADMIN' && u.active).length
  const pending = [
    ...noOwner.map((r) => ({ r, text: 'Sin dueño asignado' })),
    ...noBranch.map((r) => ({ r, text: 'Sin locales activos' })),
    ...noRuc.map((r) => ({ r, text: 'Sin RUC: no podrá facturar electrónicamente' })),
  ]
  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 overflow-hidden rounded-lg bg-abyss text-white lg:grid-cols-4">
        <Fig label="Cevicherías activas" value={`${active}/${list.length}`} />
        <Fig label="Locales activos" value={String(branches)} />
        <Fig label="Cuentas activas" value={String(activeUsers)} />
        <Fig label="Superadministradores" value={String(admins)} last />
      </section>
      <Panel title="Pendientes de configuración">
        {!pending.length ? (
          <p className="text-sm text-ink-3">Todo en orden: cada cevichería tiene dueño, local y RUC.</p>
        ) : (
          <ul className="divide-y divide-line-2">
            {pending.map((p, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  <b>{p.r.business.name}</b> · <span className="text-aji-ink">{p.text}</span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => onGo('negocios')}>
                  Revisar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  )
}

function Fig({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <div className={cx('border-white/10 px-5 py-5 [&:nth-child(odd)]:border-r lg:border-r', last && 'lg:border-r-0', 'max-lg:[&:nth-child(-n+2)]:border-b')}>
      <p className="text-sm font-semibold text-white/60">{label}</p>
      <p className="num mt-1 font-display text-4xl leading-none font-black text-celeste sm:text-5xl">{value}</p>
    </div>
  )
}

/* ---------------- Cevicherías ---------------- */
function BusinessesTab({ q }: { q: ReturnType<typeof useQuery<Row[]>> }) {
  const [term, setTerm] = useState('')
  const [status, setStatus] = useState('all')
  const [openId, setOpenId] = useState<number | null>(null)
  const list = useMemo(
    () =>
      (q.data ?? []).filter(
        (r) =>
          (status === 'all' || (status === 'active') === r.business.active) &&
          `${r.business.name} ${r.business.legalName ?? ''} ${r.business.ruc ?? ''}`.toLowerCase().includes(term.toLowerCase()),
      ),
    [q.data, term, status],
  )
  const current = q.data?.find((r) => r.business.id === openId) ?? null
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
          <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar por nombre, razón social o RUC" className="pl-9" aria-label="Buscar cevichería" />
        </div>
        <div className="w-44">
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado">
            <option value="all">Todas</option>
            <option value="active">Activas</option>
            <option value="suspended">Suspendidas</option>
          </Select>
        </div>
      </div>
      <Panel bodyClass="p-0">
        {q.isLoading ? (
          <Spinner />
        ) : q.isError ? (
          <div className="p-5">
            <ErrorNote error={q.error} />
          </div>
        ) : !list.length ? (
          <Empty icon={<Building2 className="size-5" />} title="No hay cevicherías con ese filtro" />
        ) : (
          <Table head={['Cevichería', 'RUC', 'Locales', 'Dueño', 'Estado', '']}>
            {list.map((r) => (
              <tr key={r.business.id} className="cursor-pointer hover:bg-cobalt-50/60" onClick={() => setOpenId(r.business.id)}>
                <td>
                  <p className="font-semibold">{r.business.name}</p>
                  <p className="text-xs text-ink-3">{r.business.legalName ?? '—'}</p>
                </td>
                <td className="num text-ink-2">{r.business.ruc ?? '—'}</td>
                <td className="text-ink-2">{r.branches.filter((b) => b.active).length} activos</td>
                <td className="text-ink-2">{r.owners.map((o) => o.email).join(', ') || <span className="text-aji-ink">Sin dueño</span>}</td>
                <td>
                  <Badge tone={r.business.active ? 'cian' : 'neutral'} dot>
                    {r.business.active ? 'Activa' : 'Suspendida'}
                  </Badge>
                </td>
                <td className="text-right text-sm font-semibold text-cobalt">Gestionar</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      <BusinessSheet row={current} onClose={() => setOpenId(null)} />
    </>
  )
}

function BusinessSheet({ row, onClose }: { row: Row | null; onClose: () => void }) {
  return (
    <Sheet open={!!row} onClose={onClose} title={row?.business.name ?? ''} width="max-w-2xl">
      {row && (
        <div className="space-y-8">
          <BusinessData key={`d${row.business.id}`} b={row.business} />
          <Branches key={`b${row.business.id}`} b={row.business} branches={row.branches} />
          <Owners key={`o${row.business.id}`} b={row.business} />
          <Billing key={`f${row.business.id}`} b={row.business} />
          <Lifecycle key={`l${row.business.id}`} b={row.business} />
        </div>
      )}
    </Sheet>
  )
}

function Section({ title, children, hint }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-base font-bold">{title}</h3>
      {hint && <p className="mt-0.5 text-sm text-ink-3">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function bizBody(b: Business, patch: Partial<Business>) {
  const m = { ...b, ...patch }
  return { name: m.name, legalName: m.legalName || null, ruc: m.ruc || null, currencyCode: m.currencyCode || 'PEN', businessFormat: m.businessFormat || null, active: m.active }
}

function BusinessData({ b }: { b: Business }) {
  const [f, setF] = useState({ name: b.name, legalName: b.legalName ?? '', ruc: b.ruc ?? '', businessFormat: b.businessFormat ?? '' })
  const rucOk = !f.ruc || isValidRuc(f.ruc)
  const save = useAction(() => api.put(`/businesses/${b.id}`, bizBody(b, f)), { invalidate: [['platform-businesses']], success: 'Datos actualizados' })
  const dirty = f.name !== b.name || f.legalName !== (b.legalName ?? '') || f.ruc !== (b.ruc ?? '') || f.businessFormat !== (b.businessFormat ?? '')
  return (
    <Section title="Datos de la cevichería" hint="Identidad legal del negocio: aparece en los comprobantes.">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre comercial">{(id) => <Input id={id} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
        <Field label="Razón social">{(id) => <Input id={id} value={f.legalName} onChange={(e) => setF({ ...f, legalName: e.target.value })} />}</Field>
        <Field label="RUC" error={rucOk ? undefined : 'RUC no válido: 11 dígitos y dígito verificador correcto.'}>
          {(id) => <Input id={id} value={f.ruc} maxLength={11} inputMode="numeric" onChange={(e) => setF({ ...f, ruc: e.target.value.trim() })} />}
        </Field>
        <Field label="Formato">{(id) => <Input id={id} value={f.businessFormat} onChange={(e) => setF({ ...f, businessFormat: e.target.value })} placeholder="Cevichería" />}</Field>
      </div>
      <Button className="mt-3" onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!dirty || !f.name.trim() || !rucOk}>
        Guardar cambios
      </Button>
    </Section>
  )
}

const branchBody = (x: Partial<Branch> & { name: string }) => ({
  name: x.name, address: x.address || null, active: x.active ?? true, ubigeoCode: x.ubigeoCode ?? null, department: x.department || null,
  province: x.province || null, district: x.district || null, phone: x.phone || null, timezone: x.timezone || 'America/Lima',
  dineInEnabled: x.dineInEnabled ?? true, takeoutEnabled: x.takeoutEnabled ?? true, deliveryEnabled: x.deliveryEnabled ?? true,
  reservationsEnabled: x.reservationsEnabled ?? false, publicMenuEnabled: x.publicMenuEnabled ?? false, menuSlug: x.menuSlug ?? null,
  responsibleEmployeeId: x.responsibleEmployeeId ?? null,
})

function Branches({ b, branches }: { b: Business; branches: Branch[] }) {
  const [edit, setEdit] = useState<Branch | 'new' | null>(null)
  const toggle = useAction((x: Branch) => api.put(`/branches/${x.id}`, branchBody({ ...x, active: !x.active }), { businessId: b.id }), {
    invalidate: [['platform-businesses']],
    success: 'Local actualizado',
  })
  return (
    <Section title="Locales" hint="Cada cevichería puede operar uno o varios locales.">
      <ul className="divide-y divide-line-2 rounded-md border border-line">
        {branches.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <span>
              <b>{x.name}</b>
              <span className="block text-ink-3">{[x.address, x.district, x.province].filter(Boolean).join(', ') || 'Sin dirección'}</span>
            </span>
            <span className="flex items-center gap-1">
              <Badge tone={x.active ? 'cian' : 'neutral'}>{x.active ? 'Activo' : 'Inactivo'}</Badge>
              <Button size="sm" variant="ghost" onClick={() => setEdit(x)}>
                Editar
              </Button>
              <Button size="sm" variant="ghost" loading={toggle.isPending} onClick={() => toggle.mutate(x)}>
                {x.active ? 'Desactivar' : 'Activar'}
              </Button>
            </span>
          </li>
        ))}
        {!branches.length && <li className="px-4 py-3 text-sm text-ink-3">Sin locales.</li>}
      </ul>
      <Button className="mt-3" variant="secondary" size="sm" icon={<Plus className="size-4" />} onClick={() => setEdit('new')}>
        Agregar local
      </Button>
      <BranchDialog b={b} branch={edit} onClose={() => setEdit(null)} />
    </Section>
  )
}

function BranchDialog({ b, branch, onClose }: { b: Business; branch: Branch | 'new' | null; onClose: () => void }) {
  const x = branch && branch !== 'new' ? branch : null
  const [f, setF] = useState({ name: '', address: '', district: '', province: '', department: '', phone: '' })
  const [key, setKey] = useState<unknown>(null)
  if (branch !== key) {
    setKey(branch)
    setF({ name: x?.name ?? '', address: x?.address ?? '', district: x?.district ?? '', province: x?.province ?? '', department: x?.department ?? '', phone: x?.phone ?? '' })
  }
  const save = useAction(
    () => (x ? api.put(`/branches/${x.id}`, branchBody({ ...x, ...f }), { businessId: b.id }) : api.post('/branches', branchBody({ ...f, active: true }), { businessId: b.id })),
    { invalidate: [['platform-businesses']], success: x ? 'Local actualizado' : 'Local creado', onSuccess: onClose },
  )
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <Dialog
      open={!!branch}
      onClose={onClose}
      title={x ? `Editar ${x.name}` : 'Nuevo local'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!f.name.trim()}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">{(id) => <Input id={id} value={f.name} onChange={set('name')} />}</Field>
        <Field label="Dirección" className="sm:col-span-2">{(id) => <Input id={id} value={f.address} onChange={set('address')} />}</Field>
        <Field label="Distrito">{(id) => <Input id={id} value={f.district} onChange={set('district')} />}</Field>
        <Field label="Provincia">{(id) => <Input id={id} value={f.province} onChange={set('province')} />}</Field>
        <Field label="Departamento">{(id) => <Input id={id} value={f.department} onChange={set('department')} />}</Field>
        <Field label="Teléfono">{(id) => <Input id={id} value={f.phone} onChange={set('phone')} inputMode="tel" />}</Field>
      </div>
    </Dialog>
  )
}

function Owners({ b }: { b: Business }) {
  const qc = useQueryClient()
  const members = useQuery({ queryKey: ['platform-members', b.id], queryFn: () => api.get<UserBusiness[]>(`/businesses/${b.id}/users`) })
  const [email, setEmail] = useState('')
  const owners = (members.data ?? []).filter((m) => m.owner && m.active)
  const inv = () => {
    qc.invalidateQueries({ queryKey: ['platform-members', b.id] })
    qc.invalidateQueries({ queryKey: ['platform-businesses'] })
  }
  const add = useAction(
    async () => {
      const found = await api.get<PlatformUser[]>('/users/search', { email: email.trim() })
      const u = found.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      if (!u) throw new Error('No existe una cuenta con ese correo. Créala desde "Registrar cevichería" o pide al usuario que te la confirme.')
      const existing = (members.data ?? []).find((m) => m.userId === u.id)
      if (existing) return api.put(`/businesses/${b.id}/users/${existing.id}`, { userId: u.id, employeeId: existing.employeeId, owner: true, active: true })
      return api.post(`/businesses/${b.id}/users`, { userId: u.id, employeeId: null, owner: true, active: true })
    },
    { success: 'Dueño agregado', onSuccess: () => { setEmail(''); inv() } },
  )
  const remove = useAction((m: UserBusiness) => api.put(`/businesses/${b.id}/users/${m.id}`, { userId: m.userId, employeeId: m.employeeId, owner: false, active: m.active }), {
    success: 'Ya no es dueño',
    onSuccess: inv,
  })
  return (
    <Section title="Dueños" hint="Los dueños administran su cevichería: personal, carta, caja y reportes. Debe quedar al menos uno.">
      {members.isLoading ? (
        <Spinner />
      ) : (
        <ul className="divide-y divide-line-2 rounded-md border border-line">
          {owners.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 px-4 py-3 text-sm">
              <span>
                <b>{m.userName}</b>
                <span className="block text-ink-3">{m.email}</span>
              </span>
              <Button size="sm" variant="ghost" disabled={owners.length <= 1} loading={remove.isPending} onClick={() => remove.mutate(m)} title={owners.length <= 1 ? 'Debe quedar al menos un dueño' : undefined}>
                Quitar
              </Button>
            </li>
          ))}
          {!owners.length && <li className="px-4 py-3 text-sm text-aji-ink">Sin dueño: nadie puede administrar este negocio.</li>}
        </ul>
      )}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (email.includes('@')) add.mutate(undefined)
        }}
      >
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo de una cuenta existente" aria-label="Correo del nuevo dueño" />
        <Button type="submit" variant="secondary" loading={add.isPending} disabled={!email.includes('@')}>
          Agregar
        </Button>
      </form>
    </Section>
  )
}

interface BizConfig { businessId: number; reservationsEnabled: boolean; invoiceEnvironment: 'PRUEBAS' | 'PRODUCCION' | null; billingProvider: string | null }

function Billing({ b }: { b: Business }) {
  const cfg = useQuery({
    queryKey: ['platform-config', b.id],
    queryFn: () => api.get<BizConfig>(`/business-configurations/${b.id}`).catch(() => null),
  })
  const [env, setEnv] = useState<string | null>(null)
  const [provider, setProvider] = useState<string | null>(null)
  const envV = env ?? cfg.data?.invoiceEnvironment ?? 'PRUEBAS'
  const provV = provider ?? cfg.data?.billingProvider ?? ''
  const save = useAction(
    () => {
      const body = { reservationsEnabled: cfg.data?.reservationsEnabled ?? false, invoiceEnvironment: envV, billingProvider: provV.trim() || null }
      return cfg.data ? api.put(`/business-configurations/${b.id}`, body) : api.post('/business-configurations', body, { businessId: b.id })
    },
    { invalidate: [['platform-config', b.id]], success: 'Configuración de facturación guardada' },
  )
  return (
    <Section title="Facturación electrónica" hint="Ambiente y proveedor (OSE o PSE) con el que la cevichería envía sus comprobantes a SUNAT.">
      {cfg.isLoading ? (
        <Spinner />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Ambiente">
              {(id) => (
                <Select id={id} value={envV} onChange={(e) => setEnv(e.target.value)}>
                  <option value="PRUEBAS">Pruebas (homologación)</option>
                  <option value="PRODUCCION">Producción</option>
                </Select>
              )}
            </Field>
            <Field label="Proveedor">{(id) => <Input id={id} value={provV} onChange={(e) => setProvider(e.target.value)} placeholder="Nombre del OSE/PSE" />}</Field>
          </div>
          {envV === 'PRODUCCION' && !b.ruc && <p className="mt-2 text-sm text-chicha-ink">Para producción la cevichería necesita RUC.</p>}
          <Button className="mt-3" variant="secondary" onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={envV === 'PRODUCCION' && !b.ruc}>
            Guardar
          </Button>
        </>
      )}
    </Section>
  )
}

function Lifecycle({ b }: { b: Business }) {
  const [confirm, setConfirm] = useState(false)
  const [text, setText] = useState('')
  const toggle = useAction(() => api.put(`/businesses/${b.id}`, bizBody(b, { active: !b.active })), {
    invalidate: [['platform-businesses']],
    success: b.active ? 'Cevichería suspendida' : 'Cevichería reactivada',
    onSuccess: () => {
      setConfirm(false)
      setText('')
    },
  })
  return (
    <Section title="Estado" hint="Suspender bloquea el acceso del negocio sin borrar su información ni sus comprobantes.">
      <div className="flex flex-wrap items-center gap-3">
        <Badge tone={b.active ? 'cian' : 'neutral'} dot>
          {b.active ? 'Activa' : 'Suspendida'}
        </Badge>
        <Button variant={b.active ? 'danger' : 'primary'} size="sm" onClick={() => (b.active ? setConfirm(true) : toggle.mutate(undefined))} loading={toggle.isPending}>
          {b.active ? 'Suspender cevichería' : 'Reactivar'}
        </Button>
      </div>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Suspender cevichería"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancelar
            </Button>
            <Button variant="danger" disabled={text.trim() !== b.name} loading={toggle.isPending} onClick={() => toggle.mutate(undefined)}>
              Suspender
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          El personal de <b>{b.name}</b> dejará de poder operar. Para confirmar, escribe su nombre.
        </p>
        <Input className="mt-3" value={text} onChange={(e) => setText(e.target.value)} placeholder={b.name} aria-label="Nombre de la cevichería" />
      </Dialog>
    </Section>
  )
}

/* ---------------- Usuarios ---------------- */
function UsersTab({ q }: { q: ReturnType<typeof useQuery<PlatformUser[]>> }) {
  const s = useSession()
  const [term, setTerm] = useState('')
  const [reset, setReset] = useState<PlatformUser | null>(null)
  const [role, setRole] = useState<PlatformUser | null>(null)
  const list = (q.data ?? []).filter((u) => `${u.userName} ${u.email}`.toLowerCase().includes(term.toLowerCase()))
  const toggle = useAction((u: PlatformUser) => api.put(`/users/${u.id}`, { active: !u.active }), { invalidate: [['platform-users']], success: 'Cuenta actualizada' })
  return (
    <>
      <div className="relative mb-4 w-full max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
        <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Buscar por nombre o correo" className="pl-9" aria-label="Buscar usuario" />
      </div>
      <Panel bodyClass="p-0">
        {q.isLoading ? (
          <Spinner />
        ) : q.isError ? (
          <div className="p-5">
            <ErrorNote error={q.error} />
          </div>
        ) : !list.length ? (
          <Empty icon={<Users className="size-5" />} title="Sin usuarios con ese filtro" />
        ) : (
          <Table head={['Usuario', 'Rol de plataforma', 'Estado', '']}>
            {list.map((u) => {
              const me = u.id === s.user?.id
              return (
                <tr key={u.id}>
                  <td>
                    <p className="font-semibold">
                      {u.userName} {me && <span className="text-xs font-normal text-ink-3">(tú)</span>}
                    </p>
                    <p className="text-xs text-ink-3">{u.email}</p>
                  </td>
                  <td>{u.platformRole === 'SUPERADMIN' ? <Badge tone="cobalt">Superadmin</Badge> : <span className="text-sm text-ink-2">Usuario</span>}</td>
                  <td>
                    <Badge tone={u.active ? 'cian' : 'neutral'} dot>
                      {u.active ? 'Activa' : 'Desactivada'}
                    </Badge>
                  </td>
                  <td className="space-x-1 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" icon={<KeyRound className="size-4" />} onClick={() => setReset(u)}>
                      Restablecer
                    </Button>
                    {!me && (
                      <>
                        <Button size="sm" variant="ghost" icon={<UserCog className="size-4" />} onClick={() => setRole(u)}>
                          Rol
                        </Button>
                        <Button size="sm" variant="ghost" loading={toggle.isPending} onClick={() => toggle.mutate(u)}>
                          {u.active ? 'Desactivar' : 'Activar'}
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              )
            })}
          </Table>
        )}
      </Panel>
      <p className="mt-3 text-xs text-ink-3">Restablecer cierra todas las sesiones abiertas de la cuenta. Entrega la contraseña temporal por un canal seguro y pide que la cambien.</p>
      <ResetDialog user={reset} onClose={() => setReset(null)} />
      <RoleDialog user={role} onClose={() => setRole(null)} />
    </>
  )
}

function ResetDialog({ user, onClose }: { user: PlatformUser | null; onClose: () => void }) {
  const [pass, setPass] = useState('')
  const ok = [...pass].length >= 15
  const act = useAction(() => api.put(`/users/${user!.id}/password`, { newPassword: pass }), {
    success: 'Contraseña restablecida y sesiones cerradas',
    onSuccess: () => {
      setPass('')
      onClose()
    },
  })
  return (
    <Dialog
      open={!!user}
      onClose={onClose}
      title="Restablecer contraseña"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!ok}>
            Restablecer
          </Button>
        </>
      }
    >
      <p className="mb-3 text-sm text-ink-2">
        Cuenta: <b>{user?.email}</b>
      </p>
      <Field label="Contraseña temporal" hint="Mínimo 15 caracteres." error={pass && !ok ? `Faltan ${15 - [...pass].length} caracteres.` : undefined}>
        {(id) => <Input id={id} value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" />}
      </Field>
    </Dialog>
  )
}

function RoleDialog({ user, onClose }: { user: PlatformUser | null; onClose: () => void }) {
  const next = user?.platformRole === 'SUPERADMIN' ? 'USER' : 'SUPERADMIN'
  const act = useAction(() => api.put(`/users/${user!.id}`, { platformRole: next }), { invalidate: [['platform-users']], success: 'Rol de plataforma actualizado', onSuccess: onClose })
  return (
    <Dialog
      open={!!user}
      onClose={onClose}
      title={next === 'SUPERADMIN' ? 'Dar acceso de superadmin' : 'Quitar acceso de superadmin'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant={next === 'SUPERADMIN' ? 'primary' : 'danger'} onClick={() => act.mutate(undefined)} loading={act.isPending}>
            Confirmar
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-2">
        {next === 'SUPERADMIN'
          ? `${user?.email} podrá registrar y suspender cevicherías y administrar todas las cuentas. Da este acceso solo a quien opera la plataforma.`
          : `${user?.email} volverá a ser un usuario normal y solo verá los negocios donde tenga un rol.`}
      </p>
    </Dialog>
  )
}

/* ---------------- Permisos y cumplimiento ---------------- */
function PermsTab() {
  const qc = useQueryClient()
  const catalog = useQuery({ queryKey: ['perm-catalog'], queryFn: () => api.get<CatalogEntry[]>('/security/permissions') })
  const missing = PERMISSIONS.filter((p) => !(catalog.data ?? []).some((c) => c.code === p))
  async function seed() {
    try {
      for (const code of missing) await api.post('/security/permissions', { code, description: PERM_DESC[code] })
      toast.success('Catálogo de permisos completo')
      qc.invalidateQueries({ queryKey: ['perm-catalog'] })
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title="Catálogo de permisos" actions={missing.length > 0 && <Button size="sm" icon={<KeyRound className="size-4" />} onClick={seed}>Registrar faltantes</Button>}>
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
          {[
            <>Protección de datos: Ley N.° 29733 y su Reglamento (D.S. N.° 016-2024-JUS). Cada usuario acepta la <Link to="/privacidad" className="font-semibold text-cobalt hover:underline">política de privacidad</Link> y los <Link to="/terminos" className="font-semibold text-cobalt hover:underline">términos</Link> en su primer ingreso.</>,
            <>Separación de funciones: la plataforma no opera ni consulta ventas ni datos de clientes de los negocios.</>,
            <>Sin «entrar como» otro usuario: para dar soporte, el dueño comparte pantalla. Si se implementa, debe ser con permiso del negocio, por tiempo limitado y registrado en auditoría.</>,
            <>Cada cevichería debe tener su Libro de Reclamaciones (físico o virtual) según el Código de Protección y Defensa del Consumidor.</>,
            <>Pendiente en el backend: registro de auditoría de las acciones del superadmin y tabla de consentimientos.</>,
          ].map((c, i) => (
            <li key={i} className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-cobalt" />
              <span>{c}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}
