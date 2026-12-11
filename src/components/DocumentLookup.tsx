import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { api, ApiError } from '../lib/api'
import { isValidDni, isValidRuc } from '../lib/peru'
import { Button, Field, Input } from './ui'

export interface Company { legalName: string; tradeName: string; address: string; department: string; province: string; district: string; phone: string; status: string; condition: string }
export interface Person { firstNames: string; lastNames: string }

/** Campo de RUC o DNI que, al completarse, busca los datos. Si no los encuentra, se escriben a mano. */
function LookupField<T>({ label, value, onChange, onFound, valid, length, fetcher, note, hint, invalid, className }: {
  label: string; value: string; onChange: (v: string) => void; onFound: (x: T, number: string) => void; valid: (v: string) => boolean; length: number
  fetcher: (v: string) => Promise<T>; note?: (x: T) => string | undefined; hint?: string; invalid: string; className?: string
}) {
  const current = useRef(value)
  const found = useRef(onFound)
  useEffect(() => { found.current = onFound })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ number: string; text: string }>()

  async function search(number: string) {
    setBusy(true)
    setMessage(undefined)
    try {
      const x = await fetcher(number)
      // Si el número cambió mientras llegaba la respuesta, ya no corresponde.
      if (current.current !== number) return
      found.current(x, number)
      setMessage({ number, text: note?.(x) ?? 'Datos encontrados. Revísalos antes de guardar.' })
    } catch (e) {
      if (current.current === number) setMessage({ number, text: e instanceof ApiError && e.status === 404 ? `No se encontró ese ${label}. Escribe los datos a mano.` : 'La consulta no está disponible ahora. Escribe los datos a mano.' })
    } finally {
      if (current.current === number) setBusy(false)
    }
  }

  function change(v: string) {
    const next = v.replace(/\D/g, '').slice(0, length)
    if (next === value) return
    current.current = next
    setBusy(false)
    setMessage(undefined)
    onChange(next)
    if (valid(next)) search(next)
  }

  return (
    <Field label={label} className={className} hint={busy ? 'Buscando los datos…' : message?.number === value ? message.text : value && value.length < length ? `Van ${value.length} de ${length} dígitos.` : hint} error={value.length === length && !valid(value) ? invalid : undefined}>
      {(id) => (
        <div className="flex gap-2">
          <div className="min-w-0 flex-1"><Input id={id} value={value} inputMode="numeric" onChange={(e) => change(e.target.value)} /></div>
          <Button variant="secondary" icon={<Search className="size-4" />} loading={busy} disabled={busy || !valid(value)} onClick={() => { current.current = value; search(value) }}>Consultar</Button>
        </div>
      )}
    </Field>
  )
}

export function RucField({ value, onChange, onFound, className, hint }: { value: string; onChange: (v: string) => void; onFound: (x: Company) => void; className?: string; hint?: string }) {
  return (
    <LookupField<Company>
      label="RUC" value={value} onChange={onChange} onFound={onFound} valid={isValidRuc} length={11} className={className} hint={hint}
      invalid="El RUC no es válido: revisa los 11 dígitos."
      fetcher={(number) => api.get<Company>('/document-lookup/company', { number })}
      note={(x) => {
        const bad = [x.status && x.status.toUpperCase() !== 'ACTIVO' && x.status, x.condition && x.condition.toUpperCase() !== 'HABIDO' && x.condition].filter(Boolean)
        return bad.length ? `Atención: en SUNAT este RUC figura como ${bad.join(' y ').toLowerCase()}.` : undefined
      }}
    />
  )
}

export function DniField({ businessId, value, names, onChange, className }: {
  businessId: number; value: string; names: Person; onChange: (dni: string, names?: Person) => void; className?: string
}) {
  const auto = useRef<Person>(undefined)
  return (
    <LookupField<Person>
      label="DNI" value={value} valid={isValidDni} length={8} className={className} hint="Al completarlo se llenan los nombres."
      invalid="El DNI tiene 8 dígitos."
      onChange={(dni) => {
        // Los nombres que llenó la consulta anterior ya no corresponden a este DNI.
        const stale = auto.current && auto.current.firstNames === names.firstNames && auto.current.lastNames === names.lastNames
        auto.current = undefined
        onChange(dni, stale ? { firstNames: '', lastNames: '' } : undefined)
      }}
      onFound={(x, number) => { auto.current = x; onChange(number, x) }}
      fetcher={(number) => api.get<Person>('/document-lookup/person', { businessId, number })}
    />
  )
}
