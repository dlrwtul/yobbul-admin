import { adminClient } from './client'

// ── Pricing (§ 2.7) ───────────────────────────────────────────────────────────

export interface PeakHour {
  start: string   // 'HH:MM'
  end:   string
}

export interface PricingConfig {
  baseFare:                 number   // FCFA base fare
  costPerKm:                number   // FCFA per km
  costPerMinute:            number   // FCFA per minute
  minimumFare:              number   // FCFA floor
  surgePeak:                number   // multiplier (e.g. 1.5)
  surgeRain:                number
  surgeNight:               number
  nightHourStart:           number   // hour 0-23
  nightHourEnd:             number
  platformFeePercent:       number   // % taken by platform
  driverCommissionPercent:  number   // % to driver
  cancellationFee:          number   // FCFA
  peakHours:                PeakHour[]
}

// ── AI config ─────────────────────────────────────────────────────────────────

export interface AIConfig {
  // Dispatch weights (must sum to 1)
  dispatchWeightRating:     number
  dispatchWeightDistance:   number
  dispatchWeightAcceptance: number
  dispatchWeightSpeed:      number
  // Fraud thresholds
  fraudScoreThreshold:      number   // 0-100: above = flag
  fraudAutoRejectThreshold: number   // 0-100: above = auto-reject
  // Timeouts & tolerances
  dispatchTimeoutSeconds:   number
  etaToleranceMinutes:      number
  etaBaseAccuracyFactor:    number   // 0-1
}

// ── Config history ────────────────────────────────────────────────────────────

export type ConfigType = 'pricing' | 'ai'

export interface ConfigSnapshot {
  id:       string
  type:     ConfigType
  savedAt:  string
  savedBy:  string
  note?:    string
  data:     PricingConfig | AIConfig
}

// ── API ───────────────────────────────────────────────────────────────────────

export const ConfigApi = {
  getPricing: () =>
    adminClient.get<PricingConfig>('/settings/pricing'),

  updatePricing: (data: PricingConfig) =>
    adminClient.put<PricingConfig>('/settings/pricing', data),

  getAIConfig: () =>
    adminClient.get<AIConfig>('/settings/ai'),

  updateAIConfig: (data: AIConfig) =>
    adminClient.put<AIConfig>('/settings/ai', data),

  getHistory: () =>
    adminClient.get<ConfigSnapshot[]>('/settings/history'),

  restoreSnapshot: (snapshotId: string) =>
    adminClient.post(`/settings/restore/${snapshotId}`),
}
