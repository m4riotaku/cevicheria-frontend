import { useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { api, errorMessage } from '../lib/api'
import { createBusinessWithBranch, type NewBusinessInput } from '../lib/setup'
import { findDepartment, isValidRuc, placeName } from '../lib/peru'
import type { Branch, Business, UserBusiness } from '../lib/types'
import { Button, Dialog, Field, Input, Segmented } from './ui'
import { RucField, type Company } from './DocumentLookup'
import { CompanySize, PlaceFields, usePlaceTax } from './SalesTax'

const EMPTY: NewBusinessInput = { name: '', legalName: '', ruc: '', branchName: 'Local principal', address: '', district: '', province: '', department: '', phone: '' }

interface LogLine {
  step: string
  ok: boolean
  detail?: string
}

/**
 * Alta de una cevichería por el superadministrador: negocio, primer local y la cuenta del dueño.
 * La preparación operativa (mesas, caja, carta) la hace luego el dueño desde su cuenta.
 */
export default function CreateBusiness({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: () => void }) {
  const [f, setF] = useState<NewBusinessInput>(EMPTY)
  const [owner, setOwner] = useState({ userName: '', email: '', password: '' })
  const [mode, setMode] = useState<'new' | 'existing'>('new')
  const [busy, setBusy] = useState(false)
  const [log, setLog] = useState<LogLine[]>([])
  const [done, setDone] = useState(false)
  // Lo que ya quedó creado: al reintentar se completa solo lo que falta.
  const [made, setMade] = useState<{ business: Business | null; branch: Branch | null; member: UserBusiness | null }>({ business: null, branch: null, member: null })

  const set = (k: keyof NewBusinessInput) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }))
  const setO = (k: keyof typeof owner) => (e: React.ChangeEvent<HTMLInputElement>) => setOwner((v) => ({ ...v, [k]: e.target.value }))
  const { tax, ready } = usePlaceTax(f)
  const [small, setSmall] = useState(true)
  const rucOk = !f.ruc || isValidRuc(f.ruc)
  const passOk = [...owner.password].length >= 15
  const valid = f.name.trim() && f.address.trim() && ready && f.legalName.trim() && rucOk && owner.email.includes('@') && (mode === 'existing' || (owner.userName.trim() && passOk))

  // Al cambiar el RUC se borra lo que llenó la consulta anterior; lo que escribió la persona se queda.
  const auto = useRef<Partial<NewBusinessInput>>({})
  const [filled, setFilled] = useState(false)
  function changeRuc(ruc: string) {
    const before = auto.current
    auto.current = {}
    setFilled(false)
    setF((v) => {
      const next = { ...v, ruc }
      for (const k of Object.keys(before) as (keyof NewBusinessInput)[]) if (v[k] === before[k]) next[k] = ''
      return next
    })
  }
  function fill(x: Company) {
    const data: Partial<NewBusinessInput> = { legalName: x.legalName }
    if (!f.name.trim()) data.name = x.tradeName || x.legalName
    if (!f.phone.trim()) data.phone = x.phone
    // La dirección y la zona van juntas: si ya escribió dónde está el local, no se tocan.
    const placed = [f.address, f.department, f.province, f.district].some((v) => v?.trim())
    if (!placed) {
      data.address = x.address
      if (x.department) Object.assign(data, { department: findDepartment(x.department), province: placeName(x.province), district: placeName(x.district) })
    }
    auto.current = data
    setFilled(!placed && !!x.address)
    setF((v) => ({ ...v, ...data }))
  }

  async function run() {
    setBusy(true)
    setLog([])
    const report = (step: string, ok: boolean, detail?: string) => setLog((l) => [...l, { step, ok, detail }])
    const res = made.branch ? { business: made.business, branch: made.branch } : await createBusinessWithBranch(f, report, made.business)
    let member = made.member
    let ok = false
    if (res?.business && res.branch) {
      try {
        if (tax?.zone === 'GRAVADO') {
          await api.put('/sales-tax/business', { small }, { businessId: res.business.id })
          report('Tasa de IGV guardada', true)
        }
        if (mode === 'existing') {
          const found = await api.get<{ id: number; email: string }[]>('/users/search', { email: owner.email.trim() })
          const u = found.find((x) => x.email.toLowerCase() === owner.email.trim().toLowerCase())
          if (!u) throw new Error('No existe una cuenta con ese correo.')
          await api.post(`/businesses/${res.business.id}/users`, { userId: u.id, employeeId: null, owner: true, active: true })
        } else {
          const m = member ?? await api.post<UserBusiness>(`/businesses/${res.business.id}/user-accounts`, {
            userName: owner.userName.trim(), email: owner.email.trim(), newPassword: owner.password, employeeId: null, branchId: null, roleId: null,
          })
          member = m
          await api.put(`/businesses/${res.business.id}/users/${m.id}`, { userId: m.userId, employeeId: null, owner: true, active: true })
        }
        report(`Dueño vinculado (${owner.email.trim()})`, true)
        ok = true
      } catch (e) {
        report('Falta terminar el registro', false, errorMessage(e))
      }
    }
    setMade({ business: res?.business ?? null, branch: res?.branch ?? null, member })
    setBusy(false)
    setDone(ok)
    onCreated?.()
  }

  function close() {
    if (busy) return
    setF(EMPTY)
    setSmall(true)
    setFilled(false)
    auto.current = {}
    setOwner({ userName: '', email: '', password: '' })
    setLog([])
    setDone(false)
    setMade({ business: null, branch: null, member: null })
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Registrar cevichería"
      width="max-w-2xl"
      footer={
        done ? (
          <Button onClick={close}>Listo</Button>
        ) : log.length > 0 && !busy ? (
          <>
            <Button variant="ghost" onClick={close}>
              Cerrar
            </Button>
            <Button onClick={() => setLog([])}>Corregir y reintentar</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Cancelar
            </Button>
            <Button onClick={run} loading={busy} disabled={!valid}>
              Registrar
            </Button>
          </>
        )
      }
    >
      {log.length > 0 ? (
        <div>
          <ul className="space-y-1 text-sm">
            {log.map((l, i) => (
              <li key={i} className="flex items-start gap-2">
                {l.ok ? <Check className="mt-0.5 size-4 shrink-0 text-[#13703a]" /> : <X className="mt-0.5 size-4 shrink-0 text-chicha-ink" />}
                <span>
                  {l.step}
                  {l.detail && <span className="block text-chicha-ink">{l.detail}</span>}
                </span>
              </li>
            ))}
            {busy && <li className="text-ink-3">Trabajando…</li>}
          </ul>
          {!done && !busy && (
            <p className="mt-4 rounded-md bg-aji-bg px-4 py-3 text-sm text-aji-ink">
              {made.business ? 'La cevichería ya quedó registrada, pero falta terminar. Corrige el dato y reintenta: no se duplicará.' : 'No se registró nada. Corrige el dato y vuelve a intentarlo.'}
            </p>
          )}
          {done && (
            <p className="mt-4 rounded-md bg-celeste-bg px-4 py-3 text-sm text-celeste-ink">
              Entrega al dueño su correo y contraseña. Al ingresar, él prepara su local (mesas, caja, series) y carga su carta.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {made.business && <p className="rounded-md bg-celeste-bg px-4 py-3 text-sm text-celeste-ink">{made.business.name} ya está registrada. Falta {made.branch ? 'la cuenta del dueño' : 'el local y la cuenta del dueño'}.</p>}
          <fieldset disabled={!!made.branch} className={made.branch ? 'hidden' : 'grid gap-4 sm:grid-cols-2'}>
            <RucField className="sm:col-span-2" value={f.ruc} onChange={changeRuc} onFound={fill} hint="Al completarlo se llenan los datos de SUNAT. Es opcional: sin RUC, los comprobantes salen sin él." />
            <Field label="Nombre comercial">
              {(id) => <Input id={id} value={f.name} onChange={set('name')} placeholder="Cevichería El Chavo" />}
            </Field>
            <Field label="Razón social">{(id) => <Input id={id} value={f.legalName} onChange={set('legalName')} placeholder="El Chavo S.A.C." />}</Field>
            <Field label="Nombre del local">{(id) => <Input id={id} value={f.branchName} onChange={set('branchName')} />}</Field>
            <Field label="Teléfono del local">{(id) => <Input id={id} value={f.phone} onChange={set('phone')} inputMode="tel" />}</Field>
            <Field label="Dirección del local" className="sm:col-span-2" hint={filled ? 'SUNAT da la dirección fiscal. Si el local está en otro sitio, corrige la dirección y la zona.' : undefined}>{(id) => <Input id={id} value={f.address} onChange={set('address')} placeholder="Jr. Lima 345" />}</Field>
            <PlaceFields value={f} onChange={(p) => setF({ ...f, ...p })} tax={tax} />
            {tax?.zone === 'GRAVADO' && <CompanySize small={small} tax={tax} onChange={setSmall} />}
          </fieldset>
          <fieldset className="rounded-md border border-line p-4">
            <legend className="px-1 text-sm font-bold">Dueño</legend>
            <Segmented
              className="mb-4"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'new', label: 'Cuenta nueva' },
                { value: 'existing', label: 'Usuario existente' },
              ]}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              {mode === 'new' && <Field label="Nombre de usuario">{(id) => <Input id={id} value={owner.userName} onChange={setO('userName')} placeholder="Marco Aguinaga" />}</Field>}
              <Field label="Correo" className={mode === 'existing' ? 'sm:col-span-2' : ''} hint={mode === 'existing' ? 'Un mismo dueño puede administrar varias cevicherías.' : undefined}>
                {(id) => <Input id={id} type="email" value={owner.email} onChange={setO('email')} />}
              </Field>
              {mode === 'new' && (
                <Field label="Contraseña inicial" className="sm:col-span-2" hint="Mínimo 15 caracteres. El dueño debería cambiarla al ingresar." error={owner.password && !passOk ? `Faltan ${15 - [...owner.password].length} caracteres.` : undefined}>
                  {(id) => <Input id={id} type="text" autoComplete="new-password" value={owner.password} onChange={setO('password')} />}
                </Field>
              )}
            </div>
          </fieldset>
        </div>
      )}
    </Dialog>
  )
}
