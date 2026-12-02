import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowRight, Building2, LogOut, MapPin, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { hasAccess, PERMISSIONS, useSession } from '../lib/session'
import type { Branch, Business } from '../lib/types'
import { Button, Empty, ErrorNote, Spinner } from '../components/ui'
import Logo from '../components/Logo'
import { initials } from '../lib/format'
import CreateBusiness from '../components/CreateBusiness'
import { SeaBand, WaveRule } from '../components/Sea'

interface Option {
  business: Business
  branches: Branch[]
}

async function memberOf(businessId: number, branchId: number) {
  for (const p of ['CONFIGURAR', 'PEDIDOS', 'COBRAR', 'PREPARACION', ...PERMISSIONS]) {
    if (await hasAccess(businessId, branchId, p)) return true
  }
  return false
}

export default function SelectScope() {
  const s = useSession()
  const [creating, setCreating] = useState(false)

  const q = useQuery({
    queryKey: ['scope-options', s.user?.id, s.isSuperAdmin],
    enabled: !!s.user,
    queryFn: async (): Promise<Option[]> => {
      const businesses = await api.get<Business[]>('/businesses/active')
      const withBranches = await Promise.all(
        businesses.map(async (b) => ({ business: b, branches: await api.get<Branch[]>('/branches/active', { businessId: b.id }).catch(() => [] as Branch[]) })),
      )
      if (s.isSuperAdmin) return withBranches
      const checked = await Promise.all(
        withBranches.map(async (o) => ({
          business: o.business,
          branches: (await Promise.all(o.branches.map(async (br) => ((await memberOf(o.business.id, br.id)) ? br : null)))).filter(Boolean) as Branch[],
        })),
      )
      return checked.filter((o) => o.branches.length > 0)
    },
  })

  const options = q.data ?? []
  const total = options.reduce((n, o) => n + o.branches.length, 0)

  // Si solo hay una opción, se elige sola.
  useEffect(() => {
    if (total === 1) {
      const o = options.find((x) => x.branches.length)!
      s.setScope({ business: o.business, branch: o.branches[0] })
    }
  }, [total]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative isolate min-h-dvh bg-ground">
      <header className="flex h-16 items-center justify-between border-b border-line bg-surface px-5 sm:px-8">
        <Logo width={132} />
        <Button variant="ghost" size="sm" icon={<LogOut className="size-4" />} onClick={() => s.logout()}>
          Salir
        </Button>
      </header>
      <main className="mx-auto max-w-[1040px] px-5 py-10 sm:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-5xl leading-none font-black uppercase">¿Dónde trabajas hoy?</h1>
            <WaveRule className="mt-2" />
            <p className="mt-3 text-ink-2">
              Hola{ s.user?.userName ? `, ${s.user.userName}` : ''}. Elige la cevichería y el local. Solo ves los que tienes asignados.
            </p>
          </div>
          {s.isSuperAdmin && (
            <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
              Nueva cevichería
            </Button>
          )}
        </div>

        {q.isLoading || s.userLoading ? (
          <Spinner label="Buscando tus locales" />
        ) : q.isError ? (
          <ErrorNote error={q.error} />
        ) : options.length === 0 ? (
          <div className="rounded-lg border border-line bg-surface">
            <Empty icon={<Building2 className="size-5" />} title="Tu cuenta aún no tiene un local asignado">
              {s.isSuperAdmin
                ? 'Crea la primera cevichería con su local para empezar.'
                : 'Pide al administrador del negocio que te asigne un rol en un local.'}
            </Empty>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {options.map((o, i) => (
              <motion.section
                key={o.business.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 6) * 0.04, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                className="overflow-hidden rounded-lg border border-line bg-surface"
              >
                <div className="flex items-center gap-4 border-b border-line-2 p-5">
                  <span className="grid size-12 shrink-0 place-items-center rounded-md bg-abyss font-display text-2xl font-black text-celeste">
                    {initials(o.business.name)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold">{o.business.name}</h2>
                    <p className="truncate text-sm text-ink-3">
                      {o.business.legalName ?? 'Sin razón social'}
                      {o.business.ruc ? ` · RUC ${o.business.ruc}` : ''}
                    </p>
                  </div>
                </div>
                {o.branches.length === 0 ? (
                  <p className="p-5 text-sm text-ink-3">Este negocio aún no tiene locales activos.</p>
                ) : (
                  <ul>
                    {o.branches.map((br) => (
                      <li key={br.id} className="border-b border-line-2 last:border-0">
                        <button
                          onClick={() => s.setScope({ business: o.business, branch: br })}
                          className="group flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-cobalt-50"
                        >
                          <MapPin className="size-4.5 shrink-0 text-cobalt" aria-hidden />
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{br.name}</span>
                            <span className="block truncate text-sm text-ink-3">{[br.address, br.district].filter(Boolean).join(', ') || 'Sin dirección'}</span>
                          </span>
                          <ArrowRight className="size-4.5 text-ink-3 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-cobalt" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </motion.section>
            ))}
          </div>
        )}
      </main>
      <SeaBand tone="light" className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-28" />
      <CreateBusiness open={creating} onClose={() => setCreating(false)} onCreated={() => q.refetch()} />
    </div>
  )
}
