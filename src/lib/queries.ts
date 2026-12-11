import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, errorMessage } from './api'
import { useScope } from './session'
import type {
  Account, Bill, BranchProduct, Category, Delivery, DeliveryZone, DiningTable, Employee, Order, OrderItem,
  Payment, PrepArea, Receipt, Register, Series, Shift,
} from './types'

const LIVE = { refetchInterval: 8_000, refetchOnWindowFocus: true }

export function useOrders(opts: { live?: boolean } = {}) {
  const { b, br } = useScope()
  return useQuery({
    queryKey: ['orders', b, br],
    queryFn: () => api.get<Order[]>('/orders', { businessId: b, branchId: br }),
    ...(opts.live ? LIVE : {}),
  })
}

export function useOrder(id: number | undefined) {
  const { b, br } = useScope()
  return useQuery({
    queryKey: ['order', b, br, id],
    queryFn: () => api.get<Order>(`/orders/${id}`, { businessId: b, branchId: br }),
    enabled: !!id,
  })
}

export function useOrderItems(id: number | undefined, live = false) {
  const { b, br } = useScope()
  return useQuery({
    queryKey: ['order-items', b, br, id],
    queryFn: () => api.get<OrderItem[]>(`/orders/${id}/items`, { businessId: b, branchId: br }),
    enabled: !!id,
    ...(live ? LIVE : {}),
  })
}

export function useTables(live = false) {
  const { b, br } = useScope()
  return useQuery({
    queryKey: ['tables', b, br],
    queryFn: () => api.get<DiningTable[]>('/orders-catalog/tables', { businessId: b, branchId: br }),
    ...(live ? LIVE : {}),
  })
}

export function useAreas() {
  const { b, br } = useScope()
  return useQuery({
    queryKey: ['areas', b, br],
    queryFn: () => api.get<PrepArea[]>('/orders-catalog/areas', { businessId: b, branchId: br }),
  })
}

export function useMenu() {
  const { b, br } = useScope()
  return useQuery({
    queryKey: ['menu', b, br],
    queryFn: () => api.get<BranchProduct[]>(`/branch-products/branch/${br}`, { businessId: b }),
  })
}

export function useCategories() {
  const { b } = useScope()
  return useQuery({ queryKey: ['categories', b], queryFn: () => api.get<Category[]>('/categories', { businessId: b }) })
}

export function useEmployees() {
  const { b, br } = useScope()
  return useQuery({
    queryKey: ['employees', b, br],
    queryFn: () => api.get<Employee[]>(`/businesses/${b}/branches/${br}/employees`),
    retry: false,
  })
}

/** Empleado vinculado a la cuenta que inició sesión (null si no tiene). */
export function useMyEmployeeId() {
  const { b } = useScope()
  const q = useQuery({
    queryKey: ['my-employee', b],
    queryFn: async () => (await api.get<{ employeeId: number | null }>('/auth/employee', { businessId: b })).employeeId,
    retry: false,
    staleTime: 5 * 60_000,
  })
  return q.data ?? null
}

export function useBills(enabled = true) {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['bills', b, br], queryFn: () => api.get<Bill[]>('/billing/bills', { businessId: b, branchId: br }), enabled, retry: false })
}
export function usePayments(enabled = true) {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['payments', b, br], queryFn: () => api.get<Payment[]>('/billing/payments', { businessId: b, branchId: br }), enabled, retry: false })
}
export function useReceipts(enabled = true) {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['receipts', b, br], queryFn: () => api.get<Receipt[]>('/billing/receipts', { businessId: b, branchId: br }), enabled, retry: false })
}
export function useShifts(enabled = true) {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['shifts', b, br], queryFn: () => api.get<Shift[]>('/billing/shifts', { businessId: b, branchId: br }), enabled, retry: false })
}
export function useAccounts(enabled = true) {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['accounts', b, br], queryFn: () => api.get<Account[]>('/billing/accounts', { businessId: b, branchId: br }), enabled, retry: false })
}
export function useRegisters(enabled = true) {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['registers', b, br], queryFn: () => api.get<Register[]>('/billing/registers', { businessId: b, branchId: br }), enabled, retry: false })
}
export function useSeries(enabled = true) {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['series', b, br], queryFn: () => api.get<Series[]>('/billing/series', { businessId: b, branchId: br }), enabled, retry: false })
}
export function useDeliveries() {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['deliveries', b, br], queryFn: () => api.get<Delivery[]>('/deliveries', { businessId: b, branchId: br }), ...LIVE })
}
export function useZones() {
  const { b, br } = useScope()
  return useQuery({ queryKey: ['zones', b, br], queryFn: () => api.get<DeliveryZone[]>('/delivery-zones', { businessId: b, branchId: br }) })
}

/** Mutación con toast de error y refresco de las consultas indicadas. */
export function useAction<TVars, TRes = unknown>(
  fn: (vars: TVars) => Promise<TRes>,
  opts: { invalidate?: QueryKey[]; success?: string | ((r: TRes) => string); onSuccess?: (r: TRes, v: TVars) => void; queue?: string } = {},
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    // Con «queue», los toques seguidos se atienden de uno en uno y en orden.
    scope: opts.queue ? { id: opts.queue } : undefined,
    onSuccess: (r, v) => {
      opts.invalidate?.forEach((k) => qc.invalidateQueries({ queryKey: k }))
      if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(r) : opts.success)
      opts.onSuccess?.(r, v)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })
}
