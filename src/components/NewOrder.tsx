import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { SearchInput } from './Filters'
import { useNavigate } from 'react-router-dom'
import { api, opKey } from '../lib/api'
import { useScope } from '../lib/session'
import { useAction, useEmployees, useMyEmployeeId, useOrders } from '../lib/queries'
import type { DiningTable, Order, SalesChannel } from '../lib/types'
import { Button, Dialog, Field, Input, Segmented, Select, Textarea } from './ui'
import { channelLabel } from '../lib/format'
import { isValidPhone, PHONE_ERROR } from '../lib/peru'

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
  const [chosenWaiter, setWaiter] = useState('')
  const [contact, setContact] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [notes, setNotes] = useState('')
  const [customerId, setCustomerId] = useState<number | null>(null)

  useEffect(() => {
    if (open) {
      setChannel(table ? 'MESA' : initial)
      setGuests(table ? String(Math.min(2, table.capacity)) : '2')
      setContact('')
      setPhone('')
      setAddress('')
      setNotes('')
      setCustomerId(null)
      setWaiter('')
    }
  }, [open, table, initial])

  const activeEmployees = useMemo(() => (employees.data ?? []).filter((e) => e.active !== false), [employees.data])
  // El pedido se propone a nombre de quien inició sesión.
  const myId = useMyEmployeeId()
  const suggested = [myId, branch.responsibleEmployeeId].map((id) => activeEmployees.find((e) => e.id === id)).find(Boolean) ?? activeEmployees[0]
  const waiter = chosenWaiter || String(suggested?.id ?? '')

  const create = useAction(
    () =>
      api.post<Order>('/orders', {
        businessId: b,
        branchId: br,
        number: nextOrderNumber(orders.data),
        requestKey: opKey('ped'),
        salesChannel: channel,
        customerId,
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
    isValidPhone(phone) &&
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
          <CustomerPicker
            selected={customerId}
            onPick={(c) => {
              setCustomerId(c.id)
              setContact(c.name)
              setPhone(c.phone ?? '')
              if (c.address) setAddress([c.address, c.addressReference].filter(Boolean).join(' — '))
              if (c.preferences && !notes.trim()) setNotes(c.preferences)
            }}
            onClear={() => setCustomerId(null)}
          />
        )}
        {channel !== 'MESA' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={channel === 'LLEVAR' ? 'Quién recoge' : 'Cliente'}>{(id) => <Input id={id} maxLength={150} value={contact} onChange={(e) => { setContact(e.target.value); setCustomerId(null) }} />}</Field>
            <Field label="Teléfono" error={isValidPhone(phone) ? undefined : PHONE_ERROR}>{(id) => <Input id={id} inputMode="tel" maxLength={20} value={phone} onChange={(e) => setPhone(e.target.value)} />}</Field>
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
        <Field label="Notas">{(id) => <Textarea id={id} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Alergias, cumpleaños, etc." />}</Field>
      </div>
    </Dialog>
  )
}

interface CustomerLookup {
  id: number; name: string; phone: string | null; documentType: string | null; documentNumber: string | null
  preferences: string | null; address: string | null; addressReference: string | null; district: string | null
}

/** Busca clientes frecuentes por nombre, teléfono o documento y rellena los datos de entrega. */
function CustomerPicker({ selected, onPick, onClear }: { selected: number | null; onPick: (c: CustomerLookup) => void; onClear: () => void }) {
  const { b } = useScope()
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250)
    return () => clearTimeout(t)
  }, [q])
  const found = useQuery({
    queryKey: ['customer-lookup', b, debounced],
    queryFn: () => api.get<CustomerLookup[]>('/customers/lookup', { businessId: b, q: debounced }),
    enabled: debounced.length >= 2,
    retry: false,
    staleTime: 30_000,
  })
  if (found.isError) return null
  return (
    <div className="rounded-md border border-line bg-ground p-3">
      <SearchInput value={q} onChange={setQ} label="Buscar cliente frecuente" placeholder="Cliente frecuente: nombre, teléfono o DNI" />
      {selected && !q && (
        <p className="mt-2 flex items-center justify-between text-xs text-ink-2">
          Cliente frecuente vinculado al pedido.
          <button type="button" className="font-semibold text-cobalt hover:underline" onClick={onClear}>Quitar</button>
        </p>
      )}
      {debounced.length >= 2 && (
        <ul className="mt-2 max-h-48 space-y-1 overflow-auto" role="listbox" aria-label="Clientes encontrados">
          {found.isLoading && <li className="px-2 py-1 text-sm text-ink-3">Buscando…</li>}
          {found.data && !found.data.length && <li className="px-2 py-1 text-sm text-ink-3">Sin coincidencias. Completa los datos abajo.</li>}
          {(found.data ?? []).map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={selected === c.id}
                onClick={() => {
                  onPick(c)
                  setQ('')
                }}
                className="press w-full rounded-md px-2 py-1.5 text-left hover:bg-cobalt-50"
              >
                <span className="block text-sm font-semibold">{c.name}</span>
                <span className="num block truncate text-xs text-ink-3">{[c.phone, c.address, c.district].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
