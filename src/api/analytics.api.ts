import { adminClient } from './client'

export const AnalyticsApi = {
  kpis: () =>
    adminClient.get('/dashboard/kpis'),
  liveMap: () =>
    adminClient.get('/dashboard/live-map'),
  report: (name: string, params = {}) =>
    adminClient.get(`/analytics/${name}`, { params }),
}
