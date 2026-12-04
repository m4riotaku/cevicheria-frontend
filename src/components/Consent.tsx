import { api } from '../lib/api'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useSession } from '../lib/session'
import { LEGAL_VERSION } from '../pages/Legal'
import { Button } from './ui'

export default function ConsentGate({ onAccept }: { onAccept: () => void }) {
  const s = useSession()
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-abyss/60 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="consent-title" className="w-full max-w-md rounded-lg bg-surface p-6 shadow-pop">
        <span className="grid size-12 place-items-center rounded-full bg-celeste-bg text-celeste-ink">
          <ShieldCheck className="size-6" />
        </span>
        <h2 id="consent-title" className="mt-4 text-xl font-bold">Antes de empezar</h2>
        <p className="mt-2 text-sm text-ink-2">
          Cevichavo trata datos personales de tu equipo y de los clientes según la Ley N.° 29733. Lee cómo se usan y qué se espera de ti como usuario.
        </p>
        <label className="mt-5 flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--color-cobalt)]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>
            Leí y acepto los{' '}
            <Link to="/terminos" target="_blank" className="font-semibold text-cobalt hover:underline">
              Términos de uso
            </Link>{' '}
            y la{' '}
            <Link to="/privacidad" target="_blank" className="font-semibold text-cobalt hover:underline">
              Política de privacidad
            </Link>
            .
          </span>
        </label>
        <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => s.logout()}>
            Salir
          </Button>
          <Button
            disabled={!checked || busy}
            loading={busy}
            onClick={async () => {
              setBusy(true)
              setError('')
              try { await api.post('/auth/consent?version=' + LEGAL_VERSION) }
              catch { setError('No se pudo registrar la aceptación. Inténtalo otra vez.'); return }
              finally { setBusy(false) }
              onAccept()
            }}
          >
            Aceptar y continuar
          </Button>
        </div>
      </div>
    </div>
  )
}
