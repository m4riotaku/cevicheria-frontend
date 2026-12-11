import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, ApiError, getToken, setToken, setUnauthorizedHandler } from './api'
import type { AuthUser, Branch, Business, LoginResponse } from './types'

export const PERMISSIONS = ['PEDIDOS', 'MESAS', 'COMANDAS', 'PREPARACION', 'COBRAR', 'FACTURAR', 'CAJA', 'AUTORIZAR', 'CONFIGURAR'] as const
export type Permission = (typeof PERMISSIONS)[number]

export type RoleKind = 'admin' | 'cajero' | 'mozo' | 'cocina' | 'personal'

export interface Scope {
  business: Business
  branch: Branch
}

interface SessionValue {
  token: string | null
  user: AuthUser | null
  userLoading: boolean
  scope: Scope | null
  perms: Set<Permission>
  permsLoading: boolean
  isAdmin: boolean
  isSuperAdmin: boolean
  role: RoleKind
  can: (p: Permission) => boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  setScope: (s: Scope | null) => void
}

const Ctx = createContext<SessionValue | null>(null)
const SCOPE_KEY = 'cevichavo.scope'

function readScope(): Scope | null {
  try {
    const raw = sessionStorage.getItem(SCOPE_KEY)
    return raw ? (JSON.parse(raw) as Scope) : null
  } catch {
    return null
  }
}

/** Consulta /auth/access: 204 = permitido, 403 = denegado. */
export async function hasAccess(businessId: number, branchId: number | null, permission: string) {
  try {
    await api.get('/auth/access', { businessId, branchId: branchId ?? undefined, permission })
    return true
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 404 || e.status === 400)) return false
    throw e
  }
}

export async function probePermissions(businessId: number, branchId: number) {
  const results = await Promise.all(PERMISSIONS.map((p) => hasAccess(businessId, branchId, p).then((ok) => [p, ok] as const)))
  return new Set(results.filter(([, ok]) => ok).map(([p]) => p))
}

export function roleFromPerms(perms: Set<Permission>, isAdmin: boolean): RoleKind {
  if (isAdmin) return 'admin'
  if (perms.has('COBRAR') || perms.has('CAJA') || perms.has('FACTURAR')) return 'cajero'
  if (perms.has('PEDIDOS') || perms.has('MESAS')) return 'mozo'
  if (perms.has('PREPARACION') || perms.has('COMANDAS')) return 'cocina'
  return 'personal'
}

export const roleLabel: Record<RoleKind, string> = {
  admin: 'Administrador',
  cajero: 'Cajero',
  mozo: 'Mozo',
  cocina: 'Cocina',
  personal: 'Personal',
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient()
  const [token, setTok] = useState<string | null>(getToken())
  const [scope, setScopeState] = useState<Scope | null>(() => (getToken() ? readScope() : null))

  const clear = useCallback(() => {
    setToken(null)
    setTok(null)
    setScopeState(null)
    try {
      sessionStorage.removeItem(SCOPE_KEY)
    } catch {
      /* noop */
    }
    qc.clear()
  }, [qc])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // Varias consultas pueden fallar a la vez: un solo aviso.
      if (getToken()) toast.error('Tu sesión terminó o se abrió en otro equipo. Vuelve a entrar.', { id: 'sesion', duration: 8000 })
      clear()
    })
  }, [clear])

  useEffect(() => {
    const channel = new BroadcastChannel('cevichavo.session')
    const requestId = crypto.randomUUID()
    channel.onmessage = ({data}) => {
      if (data.kind === 'request' && getToken()) channel.postMessage({kind: 'session', requestId: data.requestId, token: getToken(), scope: readScope()})
      if (data.kind === 'session' && data.requestId === requestId && !getToken()) {
        setToken(data.token)
        setTok(data.token)
        setScopeState(data.scope)
        if (data.scope) sessionStorage.setItem(SCOPE_KEY, JSON.stringify(data.scope))
      }
      if (data.kind === 'logout' && data.token === getToken()) clear()
    }
    if (!getToken()) channel.postMessage({kind: 'request', requestId})
    return () => channel.close()
  }, [clear])

  const me = useQuery({
    queryKey: ['me', token],
    queryFn: () => api.get<AuthUser>('/auth/me'),
    enabled: !!token,
    staleTime: 5 * 60_000,
    retry: false,
  })

  const isSuperAdmin = me.data?.platformRole === 'SUPERADMIN'

  const access = useQuery({
    queryKey: ['access', scope?.business.id, scope?.branch.id, token],
    queryFn: async () => {
      const perms = await probePermissions(scope!.business.id, scope!.branch.id)
      const businessAdmin = await hasAccess(scope!.business.id, null, 'CONFIGURAR')
      return { perms, businessAdmin }
    },
    enabled: !!token && !!scope,
    staleTime: 5 * 60_000,
  })

  const perms = useMemo(() => access.data?.perms ?? new Set<Permission>(), [access.data])
  // El superadministrador administra la plataforma, no opera negocios.
  const isAdmin = !isSuperAdmin && !!access.data?.businessAdmin

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<LoginResponse>('/token', { email, password })
      setToken(res.token)
      setTok(res.token)
      setScopeState(null)
      qc.clear()
    },
    [qc],
  )

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* el token pudo expirar */
    }
    const channel = new BroadcastChannel('cevichavo.session')
    channel.postMessage({kind: 'logout', token: getToken()})
    channel.close()
    clear()
  }, [clear])

  const setScope = useCallback((s: Scope | null) => {
    setScopeState(s)
    try {
      if (s) sessionStorage.setItem(SCOPE_KEY, JSON.stringify(s))
      else sessionStorage.removeItem(SCOPE_KEY)
    } catch {
      /* noop */
    }
  }, [])

  const value: SessionValue = {
    token,
    user: me.data ?? null,
    userLoading: me.isLoading,
    scope,
    perms,
    permsLoading: access.isLoading,
    isAdmin,
    isSuperAdmin,
    role: roleFromPerms(perms, isAdmin),
    can: (p) => !isSuperAdmin && (isAdmin || perms.has(p)),
    login,
    logout,
    setScope,
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSession fuera de SessionProvider')
  return v
}

/** businessId + branchId listos para las consultas. */
export function useScope() {
  const { scope } = useSession()
  if (!scope) throw new Error('Sin negocio seleccionado')
  return { b: scope.business.id, br: scope.branch.id, business: scope.business, branch: scope.branch }
}
