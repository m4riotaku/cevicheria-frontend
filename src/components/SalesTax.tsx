import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { useAction } from '../lib/queries'
import { DEPARTMENTS } from '../lib/peru'
import { Field, Input, Select } from './ui'

/** Lo decide el servidor: allí están las zonas de la Ley 27037 y las tasas de cada año. */
export interface TaxInfo { zone: 'EXONERADO' | 'GRAVADO' | 'INCOMPLETO'; smallRate: number; generalRate: number; small: boolean | null }
interface Place { district: string; province: string; department: string }

const percent = (x: number) => `${Number((Number(x) * 100).toFixed(2))} %`

export function usePlaceTax({ department, province, district }: Place) {
  const now = [department, province.trim(), district.trim()].join('|')
  const [settled, setSettled] = useState(now)
  useEffect(() => {
    const t = setTimeout(() => setSettled(now), 350)
    return () => clearTimeout(t)
  }, [now])
  const q = useQuery({
    queryKey: ['sales-tax-zone', settled],
    queryFn: () => {
      const [d, p, x] = settled.split('|')
      return api.get<TaxInfo>('/sales-tax/zone', { department: d, province: p, district: x })
    },
    enabled: !!settled.split('|')[0],
    staleTime: Infinity,
  })
  const tax = department && settled === now ? q.data : undefined
  return { tax, ready: !!tax && tax.zone !== 'INCOMPLETO' }
}

export function PlaceFields({ value, onChange, tax }: { value: Place; onChange: (v: Place) => void; tax?: TaxInfo }) {
  return (
    <>
      <Field label="Departamento">
        {(id) => (
          <Select id={id} value={value.department} onChange={(e) => onChange({ ...value, department: e.target.value })}>
            <option value="">Elige</option>
            {DEPARTMENTS.map((x) => <option key={x}>{x}</option>)}
          </Select>
        )}
      </Field>
      <Field label="Provincia">{(id) => <Input id={id} value={value.province} onChange={(e) => onChange({ ...value, province: e.target.value })} />}</Field>
      <Field label="Distrito">{(id) => <Input id={id} value={value.district} onChange={(e) => onChange({ ...value, district: e.target.value })} />}</Field>
      <p className="rounded-md bg-celeste-bg px-4 py-3 text-sm text-celeste-ink sm:col-span-2" aria-live="polite">
        {!value.department ? 'Elige el departamento para saber si las ventas pagan IGV.'
          : !tax ? 'Revisando el IGV de esta zona…'
          : tax.zone === 'INCOMPLETO' ? 'Completa la provincia y el distrito: en este departamento el IGV depende de la zona.'
          : tax.zone === 'EXONERADO' ? 'Zona exonerada: las ventas no pagan IGV (Ley de la Amazonía).'
          : 'En esta zona las ventas pagan IGV. Los precios de la carta ya lo incluyen.'}
      </p>
    </>
  )
}

export function CompanySize({ small, tax, onChange, disabled }: { small: boolean; tax: TaxInfo; onChange: (small: boolean) => void; disabled?: boolean }) {
  return (
    <Field label="Tasa de IGV" className="sm:col-span-2" hint="La reducida es para restaurantes que son micro o pequeña empresa, con ventas de hasta 1700 UIT al año. Ante la duda, consulta a tu contador.">
      {(id) => (
        <Select id={id} value={small ? 'small' : 'general'} disabled={disabled} onChange={(e) => onChange(e.target.value === 'small')}>
          <option value="small">Micro o pequeña empresa: {percent(tax.smallRate)}</option>
          <option value="general">Régimen general: {percent(tax.generalRate)}</option>
        </Select>
      )}
    </Field>
  )
}

/** IGV con el que vende el negocio; si paga, aquí se cambia la tasa. */
export function BusinessTax({ businessId }: { businessId: number }) {
  const q = useQuery({ queryKey: ['sales-tax', businessId], queryFn: () => api.get<TaxInfo>('/sales-tax/business', { businessId }) })
  const save = useAction((small: boolean) => api.put('/sales-tax/business', { small }, { businessId }), {
    invalidate: [['sales-tax', businessId]],
    success: 'Tasa actualizada: se aplica a los platos que se pidan desde ahora',
  })
  if (!q.data) return <p className="text-sm text-ink-3">{q.isError ? 'No se pudo consultar el IGV.' : 'Consultando…'}</p>
  if (q.data.zone === 'EXONERADO') return <p className="text-sm">Exonerado: todos los locales están en la Amazonía (Ley 27037). Las ventas salen con IGV S/ 0.00.</p>
  if (q.data.zone === 'INCOMPLETO') return <p className="rounded-md bg-aji-bg px-4 py-3 text-sm text-aji-ink">Falta la ubicación de un local. Edítalo y completa departamento, provincia y distrito para calcular el IGV.</p>
  return <CompanySize small={!!q.data.small} tax={q.data} disabled={save.isPending} onChange={(x) => save.mutate(x)} />
}
