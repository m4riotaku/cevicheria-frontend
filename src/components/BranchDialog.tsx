import { useState } from 'react'
import { api } from '../lib/api'
import { useAction } from '../lib/queries'
import type { Branch } from '../lib/types'
import { findDepartment } from '../lib/peru'
import { PlaceFields, usePlaceTax } from './SalesTax'
import { Button, Dialog, Field, Input } from './ui'

export const branchBody = (x: Partial<Branch> & { name: string }) => ({
  name: x.name, address: x.address || null, active: x.active ?? true, ubigeoCode: x.ubigeoCode ?? null, department: x.department || null,
  province: x.province || null, district: x.district || null, phone: x.phone || null, timezone: x.timezone || 'America/Lima',
  dineInEnabled: x.dineInEnabled ?? true, takeoutEnabled: x.takeoutEnabled ?? true, deliveryEnabled: x.deliveryEnabled ?? true,
  reservationsEnabled: x.reservationsEnabled ?? false, publicMenuEnabled: x.publicMenuEnabled ?? false, menuSlug: x.menuSlug ?? null,
  responsibleEmployeeId: x.responsibleEmployeeId ?? null,
})

export default function BranchDialog({ businessId, branch, onClose, onSaved }: { businessId: number; branch: Branch | 'new' | null; onClose: () => void; onSaved?: (b: Branch) => void }) {
  const x = branch && branch !== 'new' ? branch : null
  const [f, setF] = useState({ name: '', address: '', district: '', province: '', department: '', phone: '' })
  const [key, setKey] = useState<unknown>(null)
  if (branch !== key) {
    setKey(branch)
    setF({ name: x?.name ?? '', address: x?.address ?? '', district: x?.district ?? '', province: x?.province ?? '', department: findDepartment(x?.department), phone: x?.phone ?? '' })
  }
  const { tax, ready } = usePlaceTax(f)
  const save = useAction(
    () => (x ? api.put<Branch>(`/branches/${x.id}`, branchBody({ ...x, ...f }), { businessId }) : api.post<Branch>('/branches', branchBody({ ...f, active: true }), { businessId })),
    {
      invalidate: [['platform-businesses'], ['my-branches'], ['sales-tax']],
      success: x ? 'Local actualizado' : 'Local creado',
      onSuccess: (saved) => {
        onSaved?.(saved)
        onClose()
      },
    },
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
          <Button onClick={() => save.mutate(undefined)} loading={save.isPending} disabled={!f.name.trim() || !f.address.trim() || !ready}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2">{(id) => <Input id={id} value={f.name} onChange={set('name')} />}</Field>
        <Field label="Dirección" className="sm:col-span-2">{(id) => <Input id={id} value={f.address} onChange={set('address')} />}</Field>
        <Field label="Teléfono" className="sm:col-span-2">{(id) => <Input id={id} value={f.phone} onChange={set('phone')} inputMode="tel" />}</Field>
        <PlaceFields value={f} onChange={(p) => setF({ ...f, ...p })} tax={tax} />
      </div>
    </Dialog>
  )
}
