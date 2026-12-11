import { useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from '../../lib/api'
import { useScope } from '../../lib/session'
import { useAction, useAreas, useTables } from '../../lib/queries'
import type { DiningTable, PrepArea } from '../../lib/types'
import { Badge, Button, Dialog, Empty, Field, Input, PageHeader, Panel, Spinner, Table } from '../../components/ui'
import { DeleteButton } from '../../components/DeleteButton'

export default function Mesas() {
  const { b, br } = useScope()
  const tables = useTables()
  const areas = useAreas()
  const [edit, setEdit] = useState<DiningTable | 'new' | null>(null)
  const [areaName, setAreaName] = useState('')
  const addArea = useAction(() => api.post('/orders-catalog/areas', { businessId: b, branchId: br, name: areaName.trim(), printerDestination: null }), {
    invalidate: [['areas']],
    success: 'Área creada',
    onSuccess: () => setAreaName(''),
  })
  const toggleTable = useAction(
    (t: DiningTable) => api.put(`/orders-catalog/tables/${t.id}`, { businessId: b, branchId: br, number: t.number, zone: t.zone, capacity: t.capacity, status: t.status === 'INACTIVA' ? 'DISPONIBLE' : 'INACTIVA' }),
    { invalidate: [['tables']], success: 'Mesa actualizada' },
  )

  return (
    <>
      <PageHeader title="Mesas y cocina" description="Mesas del salón y áreas que reciben las comandas (barra fría, cocina caliente, bebidas)." actions={<Button icon={<Plus className="size-4" />} onClick={() => setEdit('new')}>Nueva mesa</Button>} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Mesas" bodyClass="p-0">
          {tables.isLoading ? (
            <Spinner />
          ) : !(tables.data ?? []).length ? (
            <Empty title="Sin mesas">Crea las mesas del salón. Si solo atiendes delivery, no las necesitas.</Empty>
          ) : (
            <Table head={['Mesa', 'Zona', 'Capacidad', 'Estado', '']}>
              {[...(tables.data ?? [])].sort((x, y) => x.number.localeCompare(y.number, 'es', { numeric: true })).map((t) => (
                <tr key={t.id}>
                  <td className="font-display text-2xl font-black">{t.number}</td>
                  <td className="text-ink-2">{t.zone ?? '—'}</td>
                  <td>{t.capacity} {t.capacity === 1 ? 'persona' : 'personas'}</td>
                  <td>
                    <Badge tone={t.status === 'DISPONIBLE' ? 'limon' : t.status === 'INACTIVA' ? 'neutral' : 'cobalt'}>{t.status.toLowerCase()}</Badge>
                  </td>
                  <td className="space-x-1 text-right whitespace-nowrap">
                    <Button size="sm" variant="ghost" onClick={() => setEdit(t)}>
                      Editar
                    </Button>
                    {(t.status === 'DISPONIBLE' || t.status === 'INACTIVA') && (
                      <Button size="sm" variant="ghost" onClick={() => toggleTable.mutate(t)}>
                        {t.status === 'INACTIVA' ? 'Activar' : 'Desactivar'}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Panel>
        <Panel title="Áreas de preparación">
          <form
            className="mb-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (areaName.trim()) addArea.mutate(undefined)
            }}
          >
            <Input value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="Barra fría" aria-label="Nombre del área" />
            <Button type="submit" loading={addArea.isPending} disabled={!areaName.trim()}>
              Agregar
            </Button>
          </form>
          <ul className="divide-y divide-line-2">
            {(areas.data ?? []).map((a) => (
              <AreaRow key={a.id} a={a} />
            ))}
            {!(areas.data ?? []).length && <li className="py-4 text-sm text-ink-3">Sin áreas. La cocina necesita al menos una.</li>}
          </ul>
        </Panel>
      </div>
      <TableDialog table={edit} onClose={() => setEdit(null)} />
    </>
  )
}

const refreshAreas = [['areas'], ['menu']]

function AreaRow({ a }: { a: PrepArea }) {
  const { b, br } = useScope()
  const [name, setName] = useState(a.name)
  // En el servidor, guardar un área también la activa.
  const save = useAction((next: string) => api.put(`/orders-catalog/areas/${a.id}`, { businessId: b, branchId: br, name: next, printerDestination: a.printerDestination }), {
    invalidate: refreshAreas, success: a.active ? 'Área actualizada' : 'Área activada',
  })
  const off = useAction(() => api.del(`/orders-catalog/areas/${a.id}`, { businessId: b, branchId: br }), { invalidate: refreshAreas, success: 'Área desactivada' })
  const dirty = !!name.trim() && name.trim() !== a.name
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      {a.active ? (
        <form className="flex w-full gap-2 sm:w-auto sm:flex-1" onSubmit={(e) => { e.preventDefault(); if (dirty) save.mutate(name.trim()) }}>
          <Input className="h-9" aria-label={`Nombre del área ${a.name}`} value={name} onChange={(e) => setName(e.target.value)} />
          {dirty && <Button size="sm" type="submit" loading={save.isPending}>Guardar</Button>}
        </form>
      ) : (
        <span className="flex w-full items-center sm:w-auto sm:flex-1 gap-2 font-semibold text-ink-3">{a.name} <Badge>Inactiva</Badge></span>
      )}
      <Button size="sm" variant="ghost" disabled={save.isPending || off.isPending} onClick={() => (a.active ? off.mutate(undefined) : save.mutate(a.name))}>
        {a.active ? 'Desactivar' : 'Activar'}
      </Button>
      <DeleteButton what={a.name} run={() => api.del(`/orders-catalog/areas/${a.id}/permanent`, { businessId: b, branchId: br })} invalidate={refreshAreas} />
    </li>
  )
}

function TableDialog({ table, onClose }: { table: DiningTable | 'new' | null; onClose: () => void }) {
  const { b, br } = useScope()
  const t = table && table !== 'new' ? table : null
  const [number, setNumber] = useState('')
  const [zone, setZone] = useState('Salón')
  const [cap, setCap] = useState('4')
  const [key, setKey] = useState<unknown>(null)
  if (table !== key) {
    setKey(table)
    setNumber(t?.number ?? '')
    setZone(t?.zone ?? 'Salón')
    setCap(String(t?.capacity ?? 4))
  }
  const act = useAction(
    () => {
      const body = { businessId: b, branchId: br, number: number.trim(), zone: zone.trim() || null, capacity: Number(cap), status: t ? null : 'DISPONIBLE' }
      return t ? api.put(`/orders-catalog/tables/${t.id}`, body) : api.post('/orders-catalog/tables', body)
    },
    { invalidate: [['tables']], success: t ? 'Mesa actualizada' : 'Mesa creada', onSuccess: onClose },
  )
  return (
    <Dialog
      open={!!table}
      onClose={onClose}
      title={t ? `Editar mesa ${t.number}` : 'Nueva mesa'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => act.mutate(undefined)} loading={act.isPending} disabled={!number.trim() || Number(cap) < 1}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-3 gap-3">
        <Field label="Número">{(id) => <Input id={id} value={number} onChange={(e) => setNumber(e.target.value)} />}</Field>
        <Field label="Zona">{(id) => <Input id={id} value={zone} onChange={(e) => setZone(e.target.value)} />}</Field>
        <Field label="Capacidad">{(id) => <Input id={id} type="number" min={1} value={cap} onChange={(e) => setCap(e.target.value)} />}</Field>
      </div>
    </Dialog>
  )
}
