import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, opKey } from '../lib/api'
import { useScope } from '../lib/session'
import { useAction, useEmployees, useOrders } from '../lib/queries'
import type { DiningTable, Order, SalesChannel } from '../lib/types'
import { Button, Dialog, Field, Input, Segmented, Select, Textarea } from './ui'
import { channelLabel } from '../lib/format'

export function nextOrderNumber(orders: Order[] | undefined) {
  const max = (orders ?? []).reduce((m, o) => Math.max(m, Number.parseInt(o.number.replace(/\D/g, ''), 10) || 0), 0)
  return String(max + 1).padStart(4, '0')
}

export function employeeName(e: { firstNames: string; lastNames: string }) {
  return `${e.firstNames} ${e.lastNames}`.trim()
}

export default function NewOrder({ open, onClose, table, channel: initial = 'MESA' }: { open: boolean; onClose: () => void; table?: DiningTable | null; channel?: SalesChannel }) {
  const { b, br, branch } = useScope()
  const nav = useNavigate()
  const orders = useOrders()
  const employees = useEmployees()
  const [channel, setChannel] = useState<SalesChannel>(table ? 'MESA' : initial)
  const [guests, setGuests] = useState('2')
  const [waiter, setWaiter] = useState('')
  const [contact, setContact] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (open) {
      setChannel(table ? 'MESA' : initial)
      setGuests(table ? String(Math.min(2, table.capacity)) : '2')
      setContact('')
      setPhone('')
      setAddress('')
      setNotes('')
    }
  }, [open, table, initial])

  const activeEmployees = useMemo(() => (employees.data ?? []).filter((e) => e.active !== false), [employees.data])
  useEffect(() => {
    if (!waiter && activeEmployees.length) {
      const resp = activeEmployees.find((e) => e.id === branch.responsibleEmployeeId)
      setWaiter(String((resp ?? activeEmployees[0]).id))
    }
  }, [activeEmployees, branch.responsibleEmployeeId, waiter])

  const create = useAction(
    () =>
      api.post<Order>('/orders', {
        businessId: b,
        branchId: br,
        number: nextOrderNumber(orders.data),
        requestKey: opKey('ped'),
        salesChannel: channel,
        customerId: null,
        tableId: channel === 'MESA' ? table?.id ?? null : null,
        waiterId: waiter ? Number(waiter) : null,
        guestCount: channel === 'MESA' ? Number(guests) || null : null,
        contactName: contact.trim() || null,
        contactPhone: phone.trim() || null,
        deliveryAddress: channel === 'DELIVERY' ? address.trim() : null,
        notes: notes.trim() || null,
      }),
    {
      invalidate: [['orders'], ['tables']],
      success: (o) => `Pedido #${o.number} abierto`,
      onSuccess: (o) => {
        onClose()
        nav(`/pedidos/${o.id}`)
      },
    },
  )

  const valid =
    (channel !== 'MESA' || (!!table && Number(guests) > 0 && Number(guests) <= table.capacity)) &&
    (channel !== 'DELIVERY' || (address.trim() && phone.trim())) &&
    (channel !== 'LLEVAR' || contact.trim())

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={table ? `Abrir mesa ${table.number}` : 'Nuevo pedido'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={() => create.mutate(undefined)} loading={create.isPending} disabled={!valid}>
            Abrir pedido
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!table && (
          <Segmented
            value={channel}
            onChange={setChannel}
            options={(['LLEVAR', 'DELIVERY'] as SalesChannel[]).map((c) => ({ value: c, label: channelLabel[c] }))}
          />
        )}
        {channel === 'MESA' && table && (
          <Field label="Comensales" hint={`Capacidad de la mesa: ${table.capacity}`}>
            {(id) => <Input id={id} type="number" min={1} max={table.capacity} value={guests} onChange={(e) => setGuests(e.target.value)} />}
          </Field>
        )}
        {channel !== 'MESA' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={channel === 'LLEVAR' ? 'Quién recoge' : 'Cliente'}>{(id) => <Input id={id} value={contact} onChange={(e) => setContact(e.target.value)} />}</Field>
            <Field label="Teléfono">{(id) => <Input id={id} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
            {channel === 'DELIVERY' && (
              <Field label="Dirección de entrega" className="sm:col-span-2">
                {(id) => <Input id={id} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Jr. Shapaja 120, Tarapoto" />}
              </Field>
            )}
          </div>
        )}
        <Field label="Mozo / responsable" hint={activeEmployees.length ? undefined : 'Sin empleados en este local: se usará tu empleado vinculado.'}>
          {(id) => (
            <Select id={id} value={waiter} onChange={(e) => setWaiter(e.target.value)} disabled={!activeEmployees.length}>
              {!activeEmployees.length && <option value="">—</option>}
              {activeEmployees.map((e) => (
                <option key={e.id} value={e.id}>
                  {employeeName(e)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {channel !== 'MESA' && (
          <p className="text-xs text-ink-3">
            Pide solo los datos necesarios para entregar el pedido. Se usan para esta atención (Ley N.° 29733).
          </p>
        )}
        <Field label="Notas">{(id) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Alergias, cumpleaños, etc." />}</Field>
      </div>
    </Dialog>
  )
}
