import { adminClient } from './client'

// ── KPIs ──────────────────────────────────────────────────────────────────────

export interface KpiData {
  activeOrders:    { value: number; delta: number }
  activeDrivers:   { value: number; total: number }
  completionRate:  { value: number; delta: number }   // percent
  avgDeliveryTime: { value: number; delta: number }   // minutes
  dailyRevenue:    { value: number; delta: number }   // FCFA
  openIncidents:   { value: number; delta: number }
}

export async function fetchKpis(): Promise<KpiData> {
  const { data } = await adminClient.get<KpiData>('/dashboard/kpis')
  return data
}

// ── Orders timeline (24h or date range) ──────────────────────────────────────

export interface OrderTimelinePoint {
  hour:      string   // 'HH:00'
  created:   number
  delivered: number
}

export async function fetchOrdersTimeline(
  from: string,
  to: string,
): Promise<OrderTimelinePoint[]> {
  const { data } = await adminClient.get<OrderTimelinePoint[]>(
    '/dashboard/orders/timeline',
    { params: { from, to } },
  )
  return data
}

// ── Revenue (30-day bar chart) ────────────────────────────────────────────────

export interface RevenueDayPoint {
  date:    string   // 'YYYY-MM-DD'
  revenue: number   // FCFA
}

export async function fetchRevenue(
  from: string,
  to: string,
): Promise<RevenueDayPoint[]> {
  const { data } = await adminClient.get<RevenueDayPoint[]>(
    '/dashboard/revenue',
    { params: { from, to } },
  )
  return data
}

// ── Payment method breakdown ──────────────────────────────────────────────────

export interface PaymentBreakdownItem {
  method: string
  count:  number
  amount: number   // FCFA
}

export async function fetchPaymentBreakdown(): Promise<PaymentBreakdownItem[]> {
  const { data } = await adminClient.get<PaymentBreakdownItem[]>(
    '/dashboard/payments/breakdown',
  )
  return data
}
