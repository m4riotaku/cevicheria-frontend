import { useState } from 'react'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus, ShieldCheck, UserPlus } from 'lucide-react'
import { toast } from 'sonner'
import { api, errorMessage } from '../../lib/api'
import { PERMISSIONS, useScope } from '../../lib/session'
import { useAction, useEmployees } from '../../lib/queries'
import type { CatalogEntry, Employee, SecurityRole, UserBusiness, UserRole } from '../../lib/types'
import { Badge, Button, cx, Dialog, Empty, ErrorNote, Field, Input, PageHeader, Panel, Select, Spinner, Table } from '../../components/ui'
import { DniField } from '../../components/DocumentLookup'
import { FilterBar, matches, SearchInput } from '../../components/Filters'
import { employeeName } from '../../components/NewOrder'
import { localDate } from '../../lib/dates'

const BASE_ROLES: { name: string; perms: string[] }[] = [
  { name: 'Mozo', perms: ['PEDIDOS', 'MESAS'] },
  { name: 'Cajero', perms: ['COBRAR', 'FACTURAR', 'CAJA', 'PEDIDOS'] },
  { name: 'Cocina', perms: ['COMANDAS', 'PREPARACION'] },
]

const PERM_LABEL: Record<string, string> = {
  PEDIDOS: 'Pedidos', MESAS: 'Mesas', COMANDAS: 'Ver comandas', PREPARACION: 'Preparar', COBRAR: 'Cobrar', FACTURAR: 'Facturar',
  CAJA: 'Caja', AUTORIZAR: 'Autorizar', CONFIGURAR: 'Configurar',
}

export default function Personal() {
  const { b, br } = useScope()
  const qc = useQueryClient()
  const employees = useEmployees()
  const allEmployees = useQuery({ queryKey: ['all-employees', b], queryFn: () => api.get<Employee[]>(`/businesses/${b}/employees`) })
  const members = useQuery({ queryKey: ['members', b], queryFn: () => api.get<UserBusiness[]>(`/businesses/${b}/users`) })
  const userRoles = useQuery({ queryKey: ['user-roles', b, br], queryFn: () => api.get<UserRole[]>(`/businesses/${b}/branches/${br}/user-roles`) })
  const roles = useQuery({ queryKey: ['roles', b], queryFn: () => api.get<SecurityRole[]>(`/businesses/${b}/roles`) })
  const catalog = useQuery({ queryKey: ['perm-catalog'], queryFn: () => api.get<CatalogEntry[]>('/security/permissions') })
  const rolePerms = useQueries({
    queries: (roles.data ?? []).map((r) => ({ queryKey: ['role-perms', b, r.id], queryFn: () => api.get<CatalogEntry[]>(`/businesses/${b}/roles/${r.id}/permissions`).catch(() => [] as CatalogEntry[]) })),
  })
  const [empOpen, setEmpOpen] = useState(false)
  const [accOpen, setAccOpen] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [q, setQ] = useState('')

  async function seedRoles() {
    setSeeding(true)
    try {
      const cat = catalog.data ?? []
      for (const base of BASE_ROLES) {
        let role = (roles.data ?? []).find((r) => r.name.toLowerCase() === base.name.toLowerCase())
        if (!role) role = await api.post<SecurityRole>(`/businesses/${b}/roles`, { name: base.name, active: true })
        const have = await api.get<CatalogEntry[]>(`/businesses/${b}/roles/${role.id}/permissions`).catch(() => [] as CatalogEntry[])
        for (const code of base.perms) {
          const p = cat.find((c) => c.code === code)
          if (p && !have.some((h) => h.id === p.id)) await api.put(`/businesses/${b}/roles/${role.id}/permissions/${p.id}`)
        }
      }
      toast.success('Roles Mozo, Cajero y Cocina listos')
      qc.invalidateQueries({ queryKey: ['roles'] })
      qc.invalidateQueries({ queryKey: ['role-perms'] })
      qc.invalidateQueries({ queryKey: ['perm-catalog'] })
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setSeeding(false)
    }
  }

  const togglePerm = useAction(
    ({ roleId, permId, on }: { roleId: number; permId: number; on: boolean }) =>
      on ? api.del(`/businesses/${b}/roles/${roleId}/permissions/${permId}`) : api.put(`/businesses/${b}/roles/${roleId}/permissions/${permId}`),
    { invalidate: [['role-perms']] },
  )

  const empName = (id: number | null) => {
    const e = allEmployees.data?.find((x) => x.id === id)
    return e ? employeeName(e) : '—'
  }

  return (
    <>
      <PageHeader
        title="Personal y accesos"
        description="Registra a tu equipo, crea sus cuentas y define qué puede hacer cada rol en este local."
        actions={
          <>
            <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setEmpOpen(true)}>
              Nuevo empleado
            </Button>
            <Button icon={<UserPlus className="size-4" />} onClick={() => setAccOpen(true)}>
              Crear cuenta de acceso
            </Button>
          </>
        }
      />
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Buscar por nombre, usuario, correo, DNI o rol" />
      </FilterBar>
      <div className="space-y-6">
        <Panel title="Cuentas de acceso en este negocio" bodyClass="p-0">
          {members.isLoading ? (
            <Spinner />
          ) : members.isError ? (
            <div className="p-5">
              <ErrorNote error={members.error} />
            </div>
          ) : (
            <Table head={['Usuario', 'Empleado', 'Rol en este local', 'Estado']}>
              {(members.data ?? [])
                .filter((m) => {
                  const emp = (employees.data ?? []).find((e) => e.id === m.employeeId)
                  const roles = (userRoles.data ?? []).filter((r) => r.userBusinessId === m.id && r.active).map((r) => r.roleName)
                  return matches(q, m.userName, m.email, emp && employeeName(emp), m.owner ? 'dueño' : '', ...roles)
                })
                .map((m) => {
                const mine = (userRoles.data ?? []).filter((r) => r.userBusinessId === m.id)
                const rs = mine.filter((r) => r.active)
                return (
                  <tr key={m.id}>
                    <td>
                      <p className="font-semibold">{m.userName}</p>
                      <p className="text-xs text-ink-3">{m.email}</p>
                    </td>
                    <td className="text-ink-2">{empName(m.employeeId)}</td>
                    <td className="space-x-1">
                      {m.owner && <Badge tone="cobalt">Dueño</Badge>}
                      {!m.owner && m.active && rs.length < 2 ? (
                        <RoleSelect member={m} assigned={mine} roles={roles.data ?? []} here={(employees.data ?? []).some((e) => e.id === m.employeeId)} />
                      ) : (
                        rs.map((r) => (
                          <Badge key={r.id} tone="limon">
                            {r.roleName}
                          </Badge>
                        ))
                      )}
                    </td>
                    <td>
                      <Badge tone={m.active ? 'limon' : 'neutral'}>{m.active ? 'Activa' : 'Inactiva'}</Badge>
                    </td>
                  </tr>
                )
              })}
            </Table>
          )}
        </Panel>

        <Panel
          title="Roles y permisos"
          actions={
            <Button size="sm" variant="secondary" icon={<ShieldCheck className="size-4" />} loading={seeding} onClick={seedRoles}>
              Crear roles Mozo, Cajero y Cocina
            </Button>
          }
          bodyClass="p-0"
        >
          {!(roles.data ?? []).length ? (
            <Empty title="Aún no hay roles">Crea los roles base con un clic y luego ajusta sus permisos.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-bold text-ink-3 uppercase">
                    <th className="px-5 py-2.5 text-left">Rol</th>
                    {PERMISSIONS.map((p) => (
                      <th key={p} className="px-2 py-2.5 text-center">
                        {PERM_LABEL[p]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(roles.data ?? []).map((r, i) => {
                    const have = rolePerms[i]?.data ?? []
                    return (
                      <tr key={r.id} className="border-b border-line-2 last:border-0">
                        <td className="px-5 py-3 font-semibold">{r.name}</td>
                        {PERMISSIONS.map((code) => {
                          const p = catalog.data?.find((c) => c.code === code)
                          const on = !!p && have.some((h) => h.id === p.id)
                          return (
                            <td key={code} className="px-2 py-3 text-center">
                              <button
                                disabled={!p || togglePerm.isPending}
                                onClick={() => p && togglePerm.mutate({ roleId: r.id, permId: p.id, on })}
                                aria-pressed={on}
                                aria-label={`${PERM_LABEL[code]} para ${r.name}`}
                                className={cx('press size-7 rounded-sm border-2 disabled:opacity-30', on ? 'border-cobalt bg-cobalt text-white' : 'border-line bg-surface hover:border-cobalt/50')}
                              >
                                {on ? <Check className="mx-auto size-4" /> : null}
                              </button>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {catalog.data && PERMISSIONS.some((p) => !catalog.data!.some((c) => c.code === p)) && (
            <p className="border-t border-line-2 px-5 py-3 text-sm text-aji-ink">
              Faltan permisos en el catálogo del sistema ({PERMISSIONS.filter((p) => !catalog.data!.some((c) => c.code === p)).join(', ')}). Pide al administrador de la plataforma que los registre.
            </p>
          )}
        </Panel>

        <Panel title="Empleados del local" bodyClass="p-0">
          {employees.isLoading ? (
            <Spinner />
          ) : !(employees.data ?? []).length ? (
            <Empty title="Sin empleados asignados a este local" />
          ) : (
            <Table head={['Nombre', 'Documento', 'Teléfono', 'Estado']}>
              {(employees.data ?? []).filter((e) => matches(q, employeeName(e), e.documentNumber, e.phone)).map((e) => (
                <tr key={e.id}>
                  <td className="font-semibold">{employeeName(e)}</td>
                  <td className="num text-ink-2">
                    {e.documentType} {e.documentNumber}
                  </td>
                  <td className="text-ink-2">{e.phone ?? '—'}</td>
                  <td>
                    <Badge tone={e.active !== false ? 'limon' : 'neutral'}>{e.active !== false ? 'Activo' : 'Cesado'}</Badge>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
      </div>
      <EmployeeDialog open={empOpen} onClose={() => setEmpOpen(false)} />
      <AccountDialog open={accOpen} onClose={() => setAccOpen(false)} employees={allEmployees.data ?? []} local={employees.data ?? []} members={members.data ?? []} roles={roles.data ?? []} />
    </>
  )
}

const assignHere = (b: number, br: number, employeeId: number) => api.post(`/businesses/${b}/branches/${br}/employee-assignments`, { employeeId, active: true })

/** Da, cambia o quita el acceso de una persona a este local; lo que tenga en otros locales no cambia. */
function RoleSelect({ member, assigned, roles, here }: { member: UserBusiness; assigned: UserRole[]; roles: SecurityRole[]; here: boolean }) {
  const { b, br } = useScope()
  const current = assigned.find((r) => r.active)
  const url = `/businesses/${b}/branches/${br}/user-roles`
  const act = useAction(
    async (roleId: number) => {
      if (roleId) {
        if (member.employeeId && !here) await assignHere(b, br, member.employeeId)
        const before = assigned.find((r) => r.roleId === roleId)
        await (before ? api.put(`${url}/${before.id}`, { active: true }) : api.post(url, { userBusinessId: member.id, roleId, active: true }))
      }
      if (current) await api.del(`${url}/${current.id}`)
    },
    { invalidate: [['user-roles'], ['employees']], success: 'Acceso a este local actualizado' },
  )
  return (
    <Select className="h-9 w-44" aria-label={`Rol de ${member.userName} en este local`} value={current?.roleId ?? 0} disabled={act.isPending} onChange={(e) => act.mutate(Number(e.target.value))}>
      <option value={0}>Sin acceso aquí</option>
      {roles.filter((r) => r.active || r.id === current?.roleId).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
    </Select>
  )
}

function EmployeeDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { b, br } = useScope()
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [dni, setDni] = useState('')
  const [phone, setPhone] = useState('')
  const act = useAction(
    async () => {
      const e = await api.post<Employee>(`/businesses/${b}/employees`, {
        firstNames: first.trim(), lastNames: last.trim(), documentType: 'DNI', documentNumber: dni, hireDate: localDate(),
        phone: phone.trim() || null, email: null, terminationDate: null, notes: null, active: true,
      })
      await assignHere(b, br, e.id)
    },
    { invalidate: [['employees'], ['all-employees']], success: 'Empleado registrado y asignado al local', onSuccess: () => { setFirst(''); setLast(''); setDni(''); setPhone(''); onClose() } },
  )
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Nuevo empleado"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!first.trim() || !last.trim() || !/^\d{8}$/.test(dni)}>
            Registrar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <DniField businessId={b} className="sm:col-span-2" value={dni} names={{ firstNames: first, lastNames: last }} onChange={(v, x) => { setDni(v); if (x) { setFirst(x.firstNames); setLast(x.lastNames) } }} />
        <Field label="Nombres">{(id) => <Input id={id} value={first} onChange={(e) => setFirst(e.target.value)} />}</Field>
        <Field label="Apellidos">{(id) => <Input id={id} value={last} onChange={(e) => setLast(e.target.value)} />}</Field>
        <Field label="Teléfono">{(id) => <Input id={id} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />}</Field>
      </div>
    </Dialog>
  )
}

function AccountDialog({ open, onClose, employees, local, members, roles }: { open: boolean; onClose: () => void; employees: Employee[]; local: Employee[]; members: UserBusiness[]; roles: SecurityRole[] }) {
  const { b, br } = useScope()
  const [user, setUser] = useState('')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [emp, setEmp] = useState('')
  const [role, setRole] = useState('')
  const free = employees.filter((e) => e.active !== false && !members.some((m) => m.employeeId === e.id))
  const act = useAction(
    async () => {
      if (emp && !local.some((e) => e.id === Number(emp))) await assignHere(b, br, Number(emp))
      return api.post(`/businesses/${b}/user-accounts`, { userName: user.trim(), email: email.trim(), newPassword: pass, employeeId: emp ? Number(emp) : null, branchId: role ? br : null, roleId: role ? Number(role) : null })
    },
    { invalidate: [['members'], ['user-roles'], ['employees']], success: 'Cuenta creada. Ya puede iniciar sesión.', onSuccess: () => { setUser(''); setEmail(''); setPass(''); setEmp(''); setRole(''); onClose() } },
  )
  const passOk = [...pass].length >= 15
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Crear cuenta de acceso"
      width="max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!user.trim() || !email.includes('@') || !passOk || !role}>
            Crear cuenta
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre de usuario">{(id) => <Input id={id} value={user} onChange={(e) => setUser(e.target.value)} placeholder="mozo.luis" />}</Field>
        <Field label="Correo">{(id) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
        <Field label="Contraseña" className="sm:col-span-2" hint="Mínimo 15 caracteres (regla del sistema)." error={pass && !passOk ? `Faltan ${15 - [...pass].length} caracteres.` : undefined}>
          {(id) => <Input id={id} type="text" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" />}
        </Field>
        <Field label="Empleado">
          {(id) => (
            <Select id={id} value={emp} onChange={(e) => setEmp(e.target.value)}>
              <option value="">Sin empleado</option>
              {free.map((e) => (
                <option key={e.id} value={e.id}>
                  {employeeName(e)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Rol en este local">
          {(id) => (
            <Select id={id} value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">Elige un rol</option>
              {roles.filter((r) => r.active).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <p className="mt-4 text-sm text-ink-3">Vincula un empleado para que sus pedidos y cobros queden a su nombre.</p>
    </Dialog>
  )
}
