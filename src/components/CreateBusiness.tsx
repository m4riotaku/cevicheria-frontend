import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { api } from '../lib/api'
import { createBusinessWithBranch, type NewBusinessInput } from '../lib/setup'
import type { UserBusiness } from '../lib/types'
import { Button, Dialog, Field, Input, Segmented } from './ui'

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

  const set = (k: keyof NewBusinessInput) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }))
  const setO = (k: keyof typeof owner) => (e: React.ChangeEvent<HTMLInputElement>) => setOwner((v) => ({ ...v, [k]: e.target.value }))
  const rucOk = !f.ruc || /^\d{11}$/.test(f.ruc)
  const passOk = [...owner.password].length >= 15
  const valid = f.name.trim() && rucOk && owner.email.includes('@') && (mode === 'existing' || (owner.userName.trim() && passOk))

  async function run() {
    setBusy(true)
    setLog([])
    const report = (step: string, ok: boolean, detail?: string) => setLog((l) => [...l, { step, ok, detail }])
    const res = await createBusinessWithBranch(f, report)
    if (res?.business) {
      try {
        if (mode === 'existing') {
          const found = await api.get<{ id: number; email: string }[]>('/users/search', { email: owner.email.trim() })
          const u = found.find((x) => x.email.toLowerCase() === owner.email.trim().toLowerCase())
          if (!u) throw new Error('No existe una cuenta con ese correo.')
          await api.post(`/businesses/${res.business.id}/users`, { userId: u.id, employeeId: null, owner: true, active: true })
        } else {
          const m = await api.post<UserBusiness>(`/businesses/${res.business.id}/user-accounts`, {
            userName: owner.userName.trim(), email: owner.email.trim(), newPassword: owner.password, employeeId: null, branchId: null, roleId: null,
          })
          await api.put(`/businesses/${res.business.id}/users/${m.id}`, { userId: m.userId, employeeId: null, owner: true, active: true })
        }
        report(`Dueño vinculado (${owner.email.trim()})`, true)
      } catch (e) {
        report('Cuenta del dueño', false, e instanceof Error ? e.message : String(e))
      }
    }
    setBusy(false)
    setDone(true)
    onCreated?.()
  }

  function close() {
    if (busy) return
    setF(EMPTY)
    setOwner({ userName: '', email: '', password: '' })
    setLog([])
    setDone(false)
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
          {done && (
            <p className="mt-4 rounded-md bg-celeste-bg px-4 py-3 text-sm text-celeste-ink">
              Entrega al dueño su correo y contraseña. Al ingresar, él prepara su local (mesas, caja, series) y carga su carta.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre comercial" className="sm:col-span-2">
              {(id) => <Input id={id} value={f.name} onChange={set('name')} placeholder="Cevichería El Chavo" autoFocus />}
            </Field>
            <Field label="Razón social">{(id) => <Input id={id} value={f.legalName} onChange={set('legalName')} placeholder="El Chavo S.A.C." />}</Field>
            <Field label="RUC" error={rucOk ? undefined : 'El RUC tiene 11 dígitos.'}>
              {(id) => <Input id={id} value={f.ruc} onChange={set('ruc')} inputMode="numeric" maxLength={11} placeholder="20123456789" />}
            </Field>
            <Field label="Nombre del local">{(id) => <Input id={id} value={f.branchName} onChange={set('branchName')} />}</Field>
            <Field label="Teléfono del local">{(id) => <Input id={id} value={f.phone} onChange={set('phone')} inputMode="tel" />}</Field>
            <Field label="Dirección" className="sm:col-span-2">{(id) => <Input id={id} value={f.address} onChange={set('address')} placeholder="Jr. Lima 345" />}</Field>
            <Field label="Distrito">{(id) => <Input id={id} value={f.district} onChange={set('district')} placeholder="Tarapoto" />}</Field>
            <Field label="Provincia">{(id) => <Input id={id} value={f.province} onChange={set('province')} placeholder="San Martín" />}</Field>
          </div>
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
