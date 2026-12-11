import { useState } from 'react'
import type { QueryKey } from '@tanstack/react-query'
import { useAction } from '../lib/queries'
import { Button } from './ui'

/** Pide confirmar en el mismo lugar: eliminar no se puede deshacer. */
export function DeleteButton({ what, run, invalidate, onDone }: { what: string; run: () => Promise<unknown>; invalidate: QueryKey[]; onDone?: () => void }) {
  const [asking, setAsking] = useState(false)
  const act = useAction(run, { invalidate, success: `Se eliminó ${what}`, onSuccess: onDone })
  if (!asking)
    return (
      <Button size="sm" variant="ghost" className="text-chicha-ink!" aria-label={`Eliminar ${what}`} onClick={() => setAsking(true)}>
        Eliminar
      </Button>
    )
  return (
    <span className="inline-flex gap-1">
      <Button size="sm" variant="danger" loading={act.isPending} onClick={() => act.mutate(undefined, { onError: () => setAsking(false) })}>
        Sí, eliminar
      </Button>
      <Button size="sm" variant="ghost" disabled={act.isPending} onClick={() => setAsking(false)}>
        No
      </Button>
    </span>
  )
}
