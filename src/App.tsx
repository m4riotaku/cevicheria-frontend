import { useQuery } from '@tanstack/react-query'
import { api } from './lib/api'
import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession, type Permission } from './lib/session'
import { Spinner } from './components/ui'
import AppShell from './layout/AppShell'
import { homeFor } from './layout/nav'
import Login from './pages/Login'
import SelectScope from './pages/SelectScope'
import { Privacidad, Terminos } from './pages/Legal'
import ConsentGate from './components/Consent'

const Plataforma = lazy(() => import('./pages/Plataforma'))
const Resumen = lazy(() => import('./pages/Resumen'))
const Salon = lazy(() => import('./pages/Salon'))
const Pedidos = lazy(() => import('./pages/Pedidos'))
const PedidoDetalle = lazy(() => import('./pages/PedidoDetalle'))
const Cocina = lazy(() => import('./pages/Cocina'))
const Caja = lazy(() => import('./pages/Caja'))
const Cobro = lazy(() => import('./pages/Cobro'))
const Comprobantes = lazy(() => import('./pages/Comprobantes'))
const Boleta = lazy(() => import('./pages/Boleta'))
const DeliveryPage = lazy(() => import('./pages/Delivery'))
const Reportes = lazy(() => import('./pages/Reportes'))
const Carta = lazy(() => import('./pages/gestion/Carta'))
const Mesas = lazy(() => import('./pages/gestion/Mesas'))
const Personal = lazy(() => import('./pages/gestion/Personal'))
const Inventario = lazy(() => import('./pages/gestion/Inventario'))
const ConfigCaja = lazy(() => import('./pages/gestion/ConfigCaja'))
const Empresas = lazy(() => import('./pages/gestion/Empresas'))

function Guard({ children, need, admin }: { children: ReactNode; need?: Permission[]; admin?: boolean }) {
  const s = useSession()
  if (s.permsLoading) return <Spinner label="Verificando permisos" />
  if (admin && !s.isAdmin) return <Navigate to={homeFor(s)} replace />
  if (need && !need.some((p) => s.can(p))) return <Navigate to={homeFor(s)} replace />
  return <>{children}</>
}

function Home() {
  const s = useSession()
  if (s.permsLoading) return <Spinner label="Verificando permisos" />
  return <Navigate to={homeFor(s)} replace />
}

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Screens />
    </Suspense>
  )
}

function Screens() {
  const s = useSession()
  const consent = useQuery({ queryKey: ['consent', s.user?.id], queryFn: () => api.get<boolean>('/auth/consent'), enabled: !!s.user })
  const loc = useLocation()
  if (loc.pathname === '/terminos' || loc.pathname === '/privacidad') {
    return (
      <Routes>
        <Route path="/terminos" element={<Terminos />} />
        <Route path="/privacidad" element={<Privacidad />} />
      </Routes>
    )
  }
  if (!s.token) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    )
  }
  if (s.userLoading) return <Spinner label="Cargando tu cuenta" />
  if (s.user && consent.isLoading) return <Spinner label="Consultando aceptación" />
  if (s.user && !consent.data) return <ConsentGate onAccept={() => void consent.refetch()} />
  if (s.isSuperAdmin) {
    return (
      <Routes>
        <Route path="*" element={<Plataforma />} />
      </Routes>
    )
  }
  if (!s.scope) {
    return (
      <Routes>
        <Route path="*" element={<SelectScope />} />
      </Routes>
    )
  }
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="resumen" element={<Guard admin><Resumen /></Guard>} />
        <Route path="salon" element={<Guard need={['PEDIDOS', 'MESAS']}><Salon /></Guard>} />
        <Route path="pedidos" element={<Guard need={['PEDIDOS', 'COBRAR']}><Pedidos /></Guard>} />
        <Route path="pedidos/:id" element={<Guard need={['PEDIDOS', 'COBRAR']}><PedidoDetalle /></Guard>} />
        <Route path="cocina" element={<Guard need={['COMANDAS', 'PREPARACION']}><Cocina /></Guard>} />
        <Route path="delivery" element={<Guard need={['PEDIDOS', 'COBRAR']}><DeliveryPage /></Guard>} />
        <Route path="caja" element={<Guard need={['CAJA', 'COBRAR']}><Caja /></Guard>} />
        <Route path="caja/cobrar/:orderId" element={<Guard need={['COBRAR']}><Cobro /></Guard>} />
        <Route path="comprobantes" element={<Guard need={['FACTURAR']}><Comprobantes /></Guard>} />
        <Route path="comprobantes/:id" element={<Guard need={['FACTURAR']}><Boleta /></Guard>} />
        <Route path="reportes" element={<Guard admin><Reportes /></Guard>} />
        <Route path="gestion/carta" element={<Guard admin><Carta /></Guard>} />
        <Route path="gestion/mesas" element={<Guard admin><Mesas /></Guard>} />
        <Route path="gestion/personal" element={<Guard admin><Personal /></Guard>} />
        <Route path="gestion/inventario" element={<Guard admin><Inventario /></Guard>} />
        <Route path="gestion/caja" element={<Guard admin><ConfigCaja /></Guard>} />
        <Route path="gestion/empresas" element={<Guard admin><Empresas /></Guard>} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  )
}
