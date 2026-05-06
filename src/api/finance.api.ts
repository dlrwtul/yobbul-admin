import { adminClient } from './client'

// ── KPIs ─────────────────────────────────────────────────────────────────────

export interface FinanceKPIs {
  dailyRevenue:       number
  weeklyRevenue:      number
  monthlyRevenue:     number
  monthlyCommissions: number
  monthlyPayouts:     number
  monthlyRefunds:     number
  dailyDelta:         number   // % vs yesterday
  weeklyDelta:        number
  monthlyDelta:       number
}

export interface RevenuePoint {
  date:        string
  revenue:     number
  commissions: number
}

// ── Transactions ──────────────────────────────────────────────────────────────

export type TransactionType =
  | 'order_payment' | 'driver_payout' | 'refund'
  | 'promo_discount' | 'credit' | 'fee'

export type TransactionStatus = 'success' | 'pending' | 'failed'

export interface Transaction {
  id:            string
  type:          TransactionType
  orderId?:      string
  driverId?:     string
  driverName?:   string
  clientId?:     string
  clientName?:   string
  amount:        number
  paymentMethod: 'wave' | 'cinetpay' | 'cash' | 'credits'
  status:        TransactionStatus
  reference:     string
  createdAt:     string
}

export interface TransactionFilters {
  type?:          TransactionType
  status?:        TransactionStatus
  paymentMethod?: string
  dateFrom?:      string
  dateTo?:        string
  search?:        string
  page?:          number
  limit?:         number
}

// ── Payouts ───────────────────────────────────────────────────────────────────

export type PayoutStatus = 'idle' | 'pending' | 'success' | 'failed'

export interface PendingPayout {
  driverId:     string
  driverName:   string
  driverPhone:  string
  balance:      number
  lastPayoutAt: string | null
  payoutStatus: PayoutStatus
}

// ── Promo codes ───────────────────────────────────────────────────────────────

export type PromoType      = 'percent' | 'fixed'
export type PromoTargeting = 'all' | 'new_users' | 'inactive'

export interface PromoCode {
  id:             string
  code:           string
  type:           PromoType
  value:          number
  usageLimit:     number | null
  usageCount:     number
  conversionRate: number
  expiresAt:      string | null
  targeting:      PromoTargeting
  active:         boolean
  createdAt:      string
}

export interface CreatePromoPayload {
  code:       string
  type:       PromoType
  value:      number
  usageLimit: number | null
  expiresAt:  string | null
  targeting:  PromoTargeting
}

// ── API ───────────────────────────────────────────────────────────────────────

export const FinanceApi = {
  kpis: () =>
    adminClient.get<FinanceKPIs>('/finance/kpis'),

  revenueChart: (days = 30) =>
    adminClient.get<RevenuePoint[]>('/finance/revenue-chart', { params: { days } }),

  transactions: (params: TransactionFilters = {}) =>
    adminClient.get<{ data: Transaction[]; total: number }>('/finance/transactions', { params }),

  pendingPayouts: () =>
    adminClient.get<PendingPayout[]>('/finance/payouts/pending'),

  triggerPayout: (driverId: string) =>
    adminClient.post<{ status: PayoutStatus }>('/finance/payouts/trigger', { driverId }),

  triggerAllPayouts: () =>
    adminClient.post<{ triggered: number }>('/finance/payouts/trigger-all'),

  promos: (params: { page?: number; limit?: number } = {}) =>
    adminClient.get<{ data: PromoCode[]; total: number }>('/finance/promos', { params }),

  createPromo: (data: CreatePromoPayload) =>
    adminClient.post<PromoCode>('/finance/promos', data),

  disablePromo: (id: string) =>
    adminClient.patch(`/finance/promos/${id}/disable`),
}
