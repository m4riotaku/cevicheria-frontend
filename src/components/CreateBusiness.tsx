import { useState } from 'react'
import { Check, X } from 'lucide-react'
import { useSession } from '../lib/session'
import { createBusinessWithBranch, loadSampleMenu, prepareBranch, type NewBusinessInput } from '../lib/setup'
import { Button, Dialog, Field, Input } from './ui'

const EMPTY: NewBusinessInput = { name: '', legalName: '', ruc: '', branchName: 'Local principal', address: '', district: '', province: '', department: '', phone: '' }

interface LogLine {
  step: string
  ok: boolean
  detail?: string
}

export default function CreateBusiness({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: () => void }) {
  const { user } = useSession()
  const [f, setF] = useState<NewBusinessInput>(EMPTY)
  const [prepare, setPrepare] = useState(true)
  const [menu, setMenu] = useState(true)
  const [busy, setBusy] = useState(false)
  const [log, setLog] = useState<LogLine[]>([])
  const [done, setDone] = useState(false)

  const set = (k: keyof NewBusinessInput) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }))
  const rucOk = !f.ruc || /^\d{11}$/.test(f.ruc)

  async function run() {
    if (!user) return
    setBusy(true)
    setLog([])
    const report = (step: string, ok: boolean, detail?: string) => setLog((l) => [...l, { step, ok, detail }])
    const res = await createBusinessWithBranch(f, report)
    if (res?.branch) {
      if (prepare) await prepareBranch(res.business.id, res.branch.id, user, report)
      if (prepare && menu) await loadSampleMenu(res.business.id, res.branch.id, report)
    }
    setBusy(false)
    setDone(true)
    onCreated?.()
  }

  function close() {
    if (busy) return
    setF(EMPTY)
    setLog([])
    setDone(false)
    onClose()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Nueva cevichería"
      width="max-w-2xl"
      footer={
        done ? (
          <Button onClick={close}>Listo</Button>
        ) : (
          <>
            <Button variant="ghost" onClick={close} disabled={busy}>
              Cancelar
            </Button>
            <Button onClick={run} loading={busy} disabled={!f.name.trim() || !rucOk}>
              Crear cevichería
            </Button>
          </>
        )
      }
    >
      {log.length > 0 ? (
        <ul className="max-h-[52vh] space-y-1 overflow-y-auto text-sm">
          {log.map((l, i) => (
            <li key={i} className="flex items-start gap-2">
              {l.ok ? <Check className="mt-0.5 size-4 shrink-0 text-limon-ink" /> : <X className="mt-0.5 size-4 shrink-0 text-chicha-ink" />}
              <span>
                {l.step}
                {l.detail && <span className="block text-chicha-ink">{l.detail}</span>}
              </span>
            </li>
          ))}
          {busy && <li className="text-ink-3">Trabajando…</li>}
        </ul>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nombre comercial" className="sm:col-span-2">
            {(id) => <Input id={id} value={f.name} onChange={set('name')} placeholder="Cevichería El Chavo" autoFocus />}
          </Field>
          <Field label="Razón social">{(id) => <Input id={id} value={f.legalName} onChange={set('legalName')} placeholder="El Chavo S.A.C." />}</Field>
          <Field label="RUC" error={rucOk ? undefined : 'El RUC tiene 11 dígitos.'}>
            {(id) => <Input id={id} value={f.ruc} onChange={set('ruc')} inputMode="numeric" maxLength={11} placeholder="20123456789" />}
          </Field>
          <Field label="Nombre del local">{(id) => <Input id={id} value={f.branchName} onChange={set('branchName')} />}</Field>
          <Field label="Teléfono">{(id) => <Input id={id} value={f.phone} onChange={set('phone')} inputMode="tel" />}</Field>
          <Field label="Dirección" className="sm:col-span-2">{(id) => <Input id={id} value={f.address} onChange={set('address')} placeholder="Jr. Lima 345" />}</Field>
          <Field label="Distrito">{(id) => <Input id={id} value={f.district} onChange={set('district')} placeholder="Tarapoto" />}</Field>
          <Field label="Provincia">{(id) => <Input id={id} value={f.province} onChange={set('province')} placeholder="San Martín" />}</Field>
          <div className="space-y-2 rounded-md bg-cobalt-50 p-4 sm:col-span-2">
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-cobalt)]" checked={prepare} onChange={(e) => setPrepare(e.target.checked)} />
              <span>
                <b>Preparar el local para vender</b>
                <span className="block text-ink-2">Te vincula como responsable y crea almacén, áreas de barra fría, cocina y bebidas, 8 mesas, cuentas de efectivo, Yape y POS, Caja 1 y series B001 y F001.</span>
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-cobalt)]" checked={menu && prepare} disabled={!prepare} onChange={(e) => setMenu(e.target.checked)} />
              <span>
                <b>Cargar carta base de cevichería</b>
                <span className="block text-ink-2">10 platos y bebidas con precio por canal, receta simple y stock inicial registrado como compra.</span>
              </span>
            </label>
          </div>
        </div>
      )}
    </Dialog>
  )
}
