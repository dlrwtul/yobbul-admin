import { adminClient } from './client'

export interface Client {
  id: string
  name: string
  phone: string
  email: string
  totalOrders: number
  totalRevenue: number
  credits: number
  createdAt: string
  status: 'active' | 'suspended' | 'banned'
}

export const ClientsApi = {
  list: (params = {}) =>
    adminClient.get<{ data: Client[]; total: number }>('/clients', { params }),
  get: (id: string) =>
    adminClient.get<Client>(`/clients/${id}`),
  credit: (id: string, amount: number, reason: string) =>
    adminClient.post(`/clients/${id}/credit`, { amount, reason }),
  debit: (id: string, amount: number, reason: string) =>
    adminClient.post(`/clients/${id}/debit`, { amount, reason }),
  suspend: (id: string, duration: number, reason: string) =>
    adminClient.post(`/clients/${id}/suspend`, { duration, reason }),
}
