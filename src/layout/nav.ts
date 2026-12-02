import {
  BarChart3, Bike, ChefHat, ClipboardList, FileText, LayoutDashboard, Package, Receipt, Store, Users, UtensilsCrossed,
  Wallet, Armchair, Building2, type LucideIcon,
} from 'lucide-react'
import type { Permission, RoleKind } from '../lib/session'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  need?: Permission[]
  admin?: boolean
}

export const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Operación',
    items: [
      { to: '/resumen', label: 'Resumen', icon: LayoutDashboard, admin: true },
      { to: '/salon', label: 'Salón', icon: Armchair, need: ['PEDIDOS', 'MESAS'] },
      { to: '/pedidos', label: 'Pedidos', icon: ClipboardList, need: ['PEDIDOS', 'COBRAR'] },
      { to: '/cocina', label: 'Cocina', icon: ChefHat, need: ['COMANDAS', 'PREPARACION'] },
      { to: '/delivery', label: 'Delivery', icon: Bike, need: ['PEDIDOS', 'COBRAR'] },
      { to: '/caja', label: 'Caja', icon: Wallet, need: ['CAJA', 'COBRAR'] },
      { to: '/comprobantes', label: 'Comprobantes', icon: Receipt, need: ['FACTURAR'] },
    ],
  },
  {
    group: 'Gestión',
    items: [
      { to: '/reportes', label: 'Reportes', icon: BarChart3, admin: true },
      { to: '/gestion/carta', label: 'Carta y precios', icon: UtensilsCrossed, admin: true },
      { to: '/gestion/mesas', label: 'Mesas y cocina', icon: Store, admin: true },
      { to: '/gestion/inventario', label: 'Inventario', icon: Package, admin: true },
      { to: '/gestion/personal', label: 'Personal y accesos', icon: Users, admin: true },
      { to: '/gestion/caja', label: 'Cajas y series', icon: FileText, admin: true },
      { to: '/gestion/empresas', label: 'Empresas y locales', icon: Building2, admin: true },
    ],
  },
]

interface Sess {
  isAdmin: boolean
  can: (p: Permission) => boolean
  role: RoleKind
}

export function visible(item: NavItem, s: Sess) {
  if (item.admin) return s.isAdmin
  if (s.isAdmin) return true
  return !item.need || item.need.some((p) => s.can(p))
}

export function homeFor(s: Sess) {
  if (s.isAdmin) return '/resumen'
  if (s.role === 'cocina') return '/cocina'
  if (s.role === 'cajero') return '/caja'
  if (s.role === 'mozo') return '/salon'
  return '/pedidos'
}
