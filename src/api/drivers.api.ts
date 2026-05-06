import { adminClient } from './client'

export type DriverStatus  = 'active' | 'suspended' | 'banned'
export type DriverLevel   = 'starter' | 'silver' | 'gold' | 'elite'
export type VehicleType   = 'moto' | 'car' | 'van'
export type DocType       = 'cni_front' | 'cni_back' | 'insurance' | 'criminal_record'
export type DocStatus     = 'pending' | 'approved' | 'rejected'
export type SuspendDuration = '1d' | '3d' | '7d' | 'indefinite'

// ── List item ─────────────────────────────────────────────────────────────────

export interface Driver {
  id: string
  name: string
  phone: string
  avatar?: string
  status: DriverStatus
  rating: number
  totalDeliveries: number
  level: DriverLevel
  vehicleType: VehicleType
  createdAt: string
}

// ── Full profile ──────────────────────────────────────────────────────────────

export interface DriverDocument {
  type:            DocType
  url:             string
  status:          DocStatus
  uploadedAt:      string
  rejectionReason?: string
}

export interface DriverProfile extends Driver {
  email:       string
  address:     string
  vehiclePlate: string
  commission:  number   // percent (e.g. 15)
  joinedAt:    string
  documents:   DriverDocument[]
  suspendedUntil?: string
}

// ── Performance data ──────────────────────────────────────────────────────────

export interface DriverStats {
  avgRating:       number   // 0-5
  completionRate:  number   // 0-100
  acceptanceRate:  number   // 0-100
  punctualityScore: number  // 0-100
  speedScore:      number   // 0-100
  totalDeliveries: number
  totalDistance:   number   // km
  avgDeliveryTime: number   // min
}

export interface DeliveryHistoryPoint {
  date:       string   // 'YYYY-MM-DD'
  deliveries: number
}

export interface DriverPerformance {
  stats:           DriverStats
  deliveryHistory: DeliveryHistoryPoint[]
}

// ── Missions (gains tab) ──────────────────────────────────────────────────────

export interface DriverMission {
  id:         string
  orderId:    string
  date:       string
  amount:     number   // FCFA
  distance:   number   // km
  duration:   number   // min
}

export interface DriverMissionsResponse {
  data:          DriverMission[]
  total:         number
  monthlyTotal:  number
}

// ── KYC ──────────────────────────────────────────────────────────────────────

export interface KYCOcrData {
  name?:        string
  dateOfBirth?: string
  idNumber?:    string
  nationality?: string
}

export interface KYCEntry {
  id:            string
  driverId:      string
  driverName:    string
  driverPhone:   string
  driverAvatar?: string
  submittedAt:   string
  aiScore:       number   // 0-100
  aiConfident:   boolean
  documents:     DriverDocument[]
  selfieUrl?:    string
  ocrData?:      KYCOcrData
  status:        'pending' | 'approved' | 'rejected'
}

export type KYCRejectReason =
  | 'document_blurry'
  | 'document_expired'
  | 'document_mismatch'
  | 'selfie_mismatch'
  | 'fake_document'
  | 'other'

// ── Filters ───────────────────────────────────────────────────────────────────

export interface DriverFilters {
  status?:      DriverStatus
  level?:       DriverLevel
  vehicleType?: VehicleType
  minRating?:   number
  search?:      string
  page?:        number
  limit?:       number
}

// ── API ───────────────────────────────────────────────────────────────────────

export const DriversApi = {
  list: (params: DriverFilters = {}) =>
    adminClient.get<{ data: Driver[]; total: number }>('/drivers', { params }),

  getProfile: (id: string) =>
    adminClient.get<DriverProfile>(`/drivers/${id}`),

  setCommission: (id: string, rate: number) =>
    adminClient.patch(`/drivers/${id}/commission`, { rate }),

  activate: (id: string, justification: string) =>
    adminClient.patch(`/drivers/${id}/status`, {
      status: 'active', justification, notify: true,
    }),

  suspend: (id: string, duration: SuspendDuration, justification: string) =>
    adminClient.patch(`/drivers/${id}/status`, {
      status: 'suspended', duration, justification, notify: true,
    }),

  ban: (id: string, justification: string) =>
    adminClient.patch(`/drivers/${id}/status`, {
      status: 'banned', justification, notify: true,
    }),

  getPerformance: (id: string) =>
    adminClient.get<DriverPerformance>(`/drivers/${id}/performance`),

  getMissions: (id: string, params: { page?: number; limit?: number; month?: string } = {}) =>
    adminClient.get<DriverMissionsResponse>(`/drivers/${id}/missions`, { params }),

  kycQueue: () =>
    adminClient.get<KYCEntry[]>('/kyc/queue'),

  kycGet: (id: string) =>
    adminClient.get<KYCEntry>(`/kyc/${id}`),

  approveKyc: (id: string) =>
    adminClient.post(`/kyc/${id}/approve`, { notify: true }),

  rejectKyc: (id: string, reason: KYCRejectReason, comment: string) =>
    adminClient.post(`/kyc/${id}/reject`, { reason, comment, notify: true }),
}
