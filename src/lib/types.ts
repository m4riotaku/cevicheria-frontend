// Tipos que reflejan los DTO y entidades del backend cevicheria-plataforma.
export type Money = number

export type SalesChannel = 'MESA' | 'LLEVAR' | 'DELIVERY'
export type OrderStatus =
  | 'SOLICITADO' | 'ABIERTO' | 'CONFIRMADO' | 'PREPARANDO' | 'LISTO' | 'ENTREGADO' | 'CERRADO' | 'RECHAZADO' | 'ANULADO' | 'FUSIONADO'
export type OrderItemStatus = 'PENDIENTE' | 'CONFIRMADO' | 'PREPARANDO' | 'LISTO' | 'ENTREGADO' | 'ANULADO'
export type DiningTableStatus = 'DISPONIBLE' | 'OCUPADA' | 'RESERVADA' | 'INACTIVA'
export type PaymentMethod = 'EFECTIVO' | 'YAPE' | 'PLIN' | 'TRANSFERENCIA' | 'TARJETA' | 'OTRO'
export type PaymentStates = 'PENDIENTE' | 'VERIFICADO' | 'RECHAZADO' | 'ANULADO'
export type FinancialAccountType = 'EFECTIVO' | 'BANCO' | 'BILLETERA' | 'POS'
export type OrderBillStates = 'ABIERTA' | 'PAGADA' | 'ANULADA'
export type SalesReceiptStates = 'BORRADOR' | 'EMITIDO' | 'ENVIADO' | 'ACEPTADO' | 'RECHAZADO' | 'BAJA_PENDIENTE' | 'ANULADO'
export type DeliveryStatus = 'PENDIENTE' | 'ASIGNADO' | 'EN_RUTA' | 'ENTREGADO' | 'FALLIDO'
export type ProductType = 'PREPARADO' | 'DIRECTO' | 'PESO' | 'COMBO'
export type PlatformRole = 'USER' | 'SUPERADMIN'

export interface LoginResponse { token: string; tokenType: string; expiresInSeconds: number }
export interface AuthUser { id: number; userName: string; email: string; platformRole: PlatformRole }

export interface Business {
  id: number; name: string; legalName: string | null; ruc: string | null; currencyCode: string | null
  businessFormat: string | null; active: boolean; createdAt?: string
}
export interface Branch {
  id: number; businessId: number; name: string; address: string | null; active: boolean
  department: string | null; province: string | null; district: string | null; phone: string | null
  dineInEnabled: boolean; takeoutEnabled: boolean; deliveryEnabled: boolean; reservationsEnabled: boolean
  responsibleEmployeeId: number | null; ubigeoCode?: string | null; timezone?: string | null
  publicMenuEnabled?: boolean; menuSlug?: string | null
}

export interface Ref { id: number; name?: string }

export interface Category { id: number; name: string; active: boolean; type: 'PRODUCTO' | 'INSUMO'; business?: Ref }
export interface Product {
  id: number; businessId: number; name: string; active: boolean; categoryId: number | null
  directIngredientId: number | null; code: string; type: ProductType; saleUnit: string | null
  imageUrl: string | null; taxCode: string | null; description: string | null
}
export interface BranchProduct {
  id: number
  product: { id: number; name: string; code?: string; type?: ProductType; imageUrl?: string | null; description?: string | null; category?: Ref | null; active?: boolean }
  preparationArea: { id: number; name: string; active?: boolean } | null
  salesChannel: SalesChannel
  price: Money
  visible: boolean
  blocked: boolean
  blockReason: string | null
  taxTreatmentCode?: string | null
  business?: Ref; branch?: Ref
}

export interface DiningTable { id: number; businessId: number; branchId: number; number: string; zone: string | null; capacity: number; status: DiningTableStatus }
export interface PrepArea { id: number; businessId: number; branchId: number; name: string; active: boolean; printerDestination: string | null }

export interface Order {
  deliveryAddress?: string | null; contactPhone?: string | null; contactName?: string | null
  id: number; businessId: number; branchId: number; number: string; salesChannel: SalesChannel; status: OrderStatus
  customerId: number | null; tableId: number | null; guestCount: number | null
  subtotal: Money; discount: Money; tax: Money; deliveryFee: Money; total: Money; notes: string | null
  /** Fecha del pedido (backend con fechas en vistas). */
  recordDate?: string | null; createdAt?: string | null
}
export interface OrderItem {
  confirmedAt?: string | null; preparationNote?: string | null
  id: number; orderId: number; productId: number; preparationAreaId: number | null; description: string
  quantity: number; unitPrice: Money; subtotal: Money; tax: Money; total: Money; status: OrderItemStatus
}

export interface Bill {
  id: number; businessId: number; branchId: number; orderId: number; number: number; status: OrderBillStates
  subtotal: Money; discount: Money; tax: Money; deliveryFee: Money; total: Money; createdAt?: string | null
}
export interface BillItem { id: number; orderBillId: number; orderItemId: number; quantity: number; total: Money }
export interface Payment {
  id: number; businessId: number; branchId: number; operationKey: string; method: PaymentMethod; direction: 'INGRESO' | 'EGRESO'
  status: PaymentStates; amount: Money; tip: Money | null; amountReceived: Money | null; changeAmount: Money | null
  recordDate?: string | null; verifiedAt?: string | null; externalReference?: string | null
}
export interface PaymentApplication { id: number; paymentId: number; orderBillId: number | null; amount: Money; status: 'APLICADA' | 'REVERTIDA' }
export interface Receipt {
  id: number; businessId: number; branchId: number; receiptSeriesId: number; number: number; orderBillId: number | null
  status: SalesReceiptStates; subtotal: Money; discount: Money; tax: Money; total: Money
  deliveryFee?: Money; recordDate?: string | null
  customerName?: string | null; customerDocumentType?: string | null; customerDocumentNumber?: string | null
}
export interface ReceiptItem { id: number; salesReceiptId: number; description: string; unit: string | null; quantity: number; unitValue: Money | null; total: Money; taxTreatmentCode?: string | null; taxRate?: number | null }
export interface Issuer { salesReceiptId: number; legalName: string; ruc: string; address: string | null; ubigeoCode: string | null }
export interface CustomerSnapshot { salesReceiptId: number; customerName: string; documentType: string | null; documentNumber: string | null; address: string | null }
export interface Series { id: number; businessId: number; branchId: number; type: string; series: string; lastNumber: number | null; active: boolean }
export interface Account { id: number; businessId: number; branchId: number; name: string; type: FinancialAccountType; currencyCode: string; identifier: string | null; openingBalance: Money; active: boolean }
export interface Register { id: number; businessId: number; branchId: number; name: string; cashAccountId: number; active: boolean }
export interface Shift {
  id: number; businessId: number; branchId: number; cashRegisterId: number; responsibleEmployeeId: number | null
  status: 'ABIERTO' | 'CERRADO'; openedAt: string; closedAt: string | null; openingFund: Money
  expectedCash: Money | null; countedCash: Money | null; difference: Money | null
}
export interface CashMovement { id: number; financialAccountId: number; cashShiftId: number | null; type: string; amount: Money; concept: string; operationKey: string; recordDate?: string | null }

export interface Employee {
  id: number; businessId: number; firstNames: string; lastNames: string; documentType: string; documentNumber: string
  hireDate: string | null; terminationDate: string | null; phone: string | null; email: string | null; active: boolean | null; notes: string | null
}
export interface UserBusiness { id: number; businessId: number; userId: number; userName: string; email: string; employeeId: number | null; owner: boolean; active: boolean }
export interface SecurityRole { id: number; businessId: number; name: string; active: boolean }
export interface UserRole { id: number; businessId: number; branchId: number; userBusinessId: number; roleId: number; roleName: string; active: boolean }
export interface BusinessRole { id: number; businessId: number; userBusinessId: number; roleId: number; roleName: string; active: boolean }
export interface CatalogEntry { id: number; code: string; description: string }

export interface Delivery {
  outstandingAmount?: Money
  id: number; businessId: number; branchId: number; orderId: number; deliveryZoneId: number; driverEmployeeId: number | null
  driverName: string | null; driverPhone: string | null; address: string; deliveryFeeSnapshot: Money; estimatedMinutes: number | null
  cashOnDeliveryAmount: Money | null; dispatchedAt: string | null; deliveredAt: string | null; status: DeliveryStatus
  addressReference: string | null; createdAt: string
}
export interface DeliveryZone { id: number; businessId: number; branchId: number; name: string; active: boolean; fee: Money; minimumOrderAmount: Money; estimatedMinutes: number | null }

export interface Customer { id: number; name: string; documentType: string | null; documentNumber: string | null; phone: string | null; email: string | null; preferences: string | null; active: boolean; business?: Ref }

export interface Ingredient { id: number; name: string; code: string; baseUnit: string; active: boolean; perishable: boolean; category?: Ref | null }
export interface InventoryBalance { id: number; quantity: number; averageCost: number; minimumStock: number; ingredient: { id: number; name: string; baseUnit?: string; code?: string }; warehouse: { id: number; name: string } }
export interface Supplier { id: number; businessId: number; name: string; documentType: string; documentNumber: string; contactName: string | null; phone: string | null; email: string | null; address: string | null; creditDays: number | null; active: boolean }
export interface Warehouse { id: number; name: string; active: boolean; branch?: Ref }
