import { useState } from 'react'
import { api } from '../lib/api'
import { useScope } from '../lib/session'
import { useAction, useCategories } from '../lib/queries'
import type { Category } from '../lib/types'
import { Badge, Button, Dialog, Input, Spinner } from './ui'
import { DeleteButton } from './DeleteButton'

const refresh = [['categories'], ['menu'], ['ingredients']]

/** Categorías de platos o de insumos: renombrar, desactivar o eliminar las que nadie usa. */
export function CategoriesDialog({ type, open, onClose }: { type: Category['type']; open: boolean; onClose: () => void }) {
  const { b } = useScope()
  const cats = useCategories()
  const [name, setName] = useState('')
  const add = useAction(() => api.post('/categories', { business: { id: b }, name: name.trim(), type, active: true }), {
    invalidate: refresh, success: 'Categoría creada', onSuccess: () => setName(''),
  })
  const list = (cats.data ?? []).filter((c) => c.type === type).sort((x, y) => Number(y.active) - Number(x.active) || x.name.localeCompare(y.name, 'es'))
  return (
    <Dialog open={open} onClose={onClose} title={type === 'PRODUCTO' ? 'Categorías de la carta' : 'Categorías de insumos'} width="max-w-xl">
      <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (name.trim()) add.mutate(undefined) }}>
        <Input aria-label="Nueva categoría" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nueva categoría" />
        <Button type="submit" loading={add.isPending} disabled={!name.trim()}>Agregar</Button>
      </form>
      {cats.isLoading ? (
        <Spinner />
      ) : (
        <ul className="divide-y divide-line-2">
          {list.map((c) => <CategoryRow key={c.id} c={c} />)}
          {!list.length && <li className="py-4 text-sm text-ink-3">Aún no hay categorías.</li>}
        </ul>
      )}
      <p className="mt-3 text-sm text-ink-3">Desactivar una categoría no quita lo que ya está en ella: solo deja de ofrecerse para lo nuevo.</p>
    </Dialog>
  )
}

function CategoryRow({ c }: { c: Category }) {
  const { b } = useScope()
  const [name, setName] = useState(c.name)
  const save = useAction(
    (patch: { name?: string; active?: boolean }) => api.put(`/categories/${c.id}`, { name: patch.name ?? c.name, type: c.type, active: patch.active ?? c.active }, { businessId: b }),
    { invalidate: refresh, success: 'Categoría actualizada' },
  )
  const dirty = !!name.trim() && name.trim() !== c.name
  return (
    <li className="flex flex-wrap items-center gap-2 py-2">
      <form className="flex w-full gap-2 sm:w-auto sm:flex-1" onSubmit={(e) => { e.preventDefault(); if (dirty) save.mutate({ name: name.trim() }) }}>
        <Input className="h-9" aria-label={`Nombre de ${c.name}`} value={name} onChange={(e) => setName(e.target.value)} />
        {dirty && <Button size="sm" type="submit" loading={save.isPending}>Guardar</Button>}
      </form>
      {!c.active && <Badge>Inactiva</Badge>}
      <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => save.mutate({ active: !c.active })}>{c.active ? 'Desactivar' : 'Activar'}</Button>
      <DeleteButton what={c.name} run={() => api.del(`/categories/${c.id}`, { businessId: b })} invalidate={refresh} />
    </li>
  )
}
