import { adminClient } from './client'

export type OrderStatus =
  | 'pending' | 'searching' | 'assigned'
  | 'collecting' | 'collected' | 'delivering' | 'delivered'
  | 'cancelled' | 'failed'

export type PaymentMethod = 'wave' | 'cinetpay' | 'cash'

export interface OrderClient {
  id: string
  name: string
  phone: string
  avatar?: string
}

export interface OrderDriver {
  id: string
  name: string
  phone: string
  avatar?: string
  vehicle: 'moto' | 'car' | 'van'
}

export interface OrderTimelineEvent {
  status: OrderStatus
  timestamp: string
  note?: string
  actor?: string
}

export interface OrderNote {
  id: string
  text: string
  author: string
  createdAt: string
}

export interface Order {
  id: string
  client: OrderClient
  driver: OrderDriver | null
  status: OrderStatus
  amount: number
  paymentMethod: PaymentMethod
  zone: string
  createdAt: string
  eta: string | null
  pickupAddress: string
  deliveryAddress: string
}

export interface OrderDetail extends Order {
  distance: number
  weight?: number
  timeline: OrderTimelineEvent[]
  photos: { pickup?: string; delivery?: string }
  notes: OrderNote[]
  refundedAmount: number
}

export interface OrderListResponse {
  data: Order[]
  total: number
}

export interface OrderFilters {
  status?: string[]
  dateFrom?: string
  dateTo?: string
  paymentMethod?: string
  search?: string
  page?: number
  limit?: number
}

export type RefundReason =
  | 'product_missing'
  | 'delivery_failed'
  | 'wrong_item'
  | 'customer_request'
  | 'other'

export const OrdersApi = {
  list: (filters: OrderFilters = {}) =>
    adminClient.get<OrderListResponse>('/orders', { params: filters }),

  get: (id: string) =>
    adminClient.get<OrderDetail>(`/orders/${id}`),

  reassign: (id: string, driverId: string) =>
    adminClient.patch(`/orders/${id}/reassign`, { driverId }),

  forceStatus: (id: string, status: string, note: string) =>
    adminClient.patch(`/orders/${id}/force-status`, { status, note }),

  cancel: (id: string, reason: string) =>
    adminClient.patch(`/orders/${id}/cancel`, { reason }),

  refund: (id: string, payload: {
    amount: number
    reason: RefundReason
    reasonNote?: string
    channel: 'wave' | 'credits'
  }) => adminClient.post(`/orders/${id}/refund`, payload),

  addNote: (id: string, text: string) =>
    adminClient.post(`/orders/${id}/notes`, { text }),
}
