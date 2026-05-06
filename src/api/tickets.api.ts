import { adminClient } from './client'

// ── Types ─────────────────────────────────────────────────────────────────────

export type TicketPriority = 'urgent' | 'high' | 'normal' | 'low'
export type TicketStatus   = 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed'
export type TicketType     =
  | 'refund_request' | 'delivery_issue' | 'driver_complaint'
  | 'payment_issue'  | 'app_bug' | 'other'

export type SenderType = 'client' | 'driver'

// ── List item ─────────────────────────────────────────────────────────────────

export interface Ticket {
  id:         string
  senderId:   string
  senderName: string
  senderType: SenderType
  subject:    string
  type:       TicketType
  priority:   TicketPriority
  status:     TicketStatus
  assignedTo: string | null
  assignedToName: string | null
  createdAt:  string
  lastReply:  string | null
}

// ── Detail ────────────────────────────────────────────────────────────────────

export interface TicketMessage {
  id:          string
  senderName:  string
  senderType:  'client' | 'driver' | 'agent' | 'bot'
  body:        string
  internal:    boolean
  createdAt:   string
}

export interface TicketSenderProfile {
  id:     string
  name:   string
  phone:  string
  email?: string
  avatar?: string
  type:   SenderType
  totalTickets: number
}

export interface TicketLinkedOrder {
  id:            string
  status:        string
  amount:        number
  paymentMethod: string
  pickupAddress: string
  deliveryAddress: string
  createdAt:     string
}

export interface TicketAction {
  id:        string
  type:      string
  description: string
  actorName: string
  createdAt: string
}

export interface TicketDetail extends Ticket {
  messages:    TicketMessage[]
  sender:      TicketSenderProfile
  linkedOrder: TicketLinkedOrder | null
  actions:     TicketAction[]
}

// ── Filters ───────────────────────────────────────────────────────────────────

export interface TicketFilters {
  priority?:  TicketPriority
  status?:    TicketStatus
  type?:      TicketType
  agentId?:   string
  dateFrom?:  string
  dateTo?:    string
  search?:    string
  page?:      number
  limit?:     number
}

// ── AI suggestions ────────────────────────────────────────────────────────────

export interface AISuggestionsPayload {
  ticket_subject:  string
  ticket_body:     string
  order_context:   string | null
  client_history:  string | null
}

// ── API ───────────────────────────────────────────────────────────────────────

export const TicketsApi = {
  list: (params: TicketFilters = {}) =>
    adminClient.get<{ data: Ticket[]; total: number }>('/tickets', { params }),

  getDetail: (id: string) =>
    adminClient.get<TicketDetail>(`/tickets/${id}`),

  reply: (id: string, message: string, internal = false) =>
    adminClient.post(`/tickets/${id}/reply`, { message, internal }),

  updateStatus: (id: string, status: TicketStatus) =>
    adminClient.patch(`/tickets/${id}`, { status }),

  updatePriority: (id: string, priority: TicketPriority) =>
    adminClient.patch(`/tickets/${id}`, { priority }),

  assign: (id: string, agentId: string) =>
    adminClient.patch(`/tickets/${id}/assign`, { agentId }),

  escalate: (id: string, note: string) =>
    adminClient.post(`/tickets/${id}/escalate`, { note }),

  credit: (id: string, amount: number, note: string) =>
    adminClient.post(`/tickets/${id}/credit`, { amount, note }),

  urgentUnassignedCount: () =>
    adminClient.get<{ count: number }>('/tickets/urgent-unassigned-count'),

  aiSuggestions: (payload: AISuggestionsPayload) =>
    adminClient.post<{ suggestions: string[] }>('/ai/support-suggestions', payload),

  listAgents: () =>
    adminClient.get<{ id: string; name: string }[]>('/admin/agents'),
}
