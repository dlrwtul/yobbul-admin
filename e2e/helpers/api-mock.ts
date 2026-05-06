import type { Page, Route } from '@playwright/test'

const API = '**/api/v1/admin'

// ── Typed fixture helpers ─────────────────────────────────────────────────────

export const FIXTURES = {
  adminUser: {
    id: 'usr-001',
    name: 'Amadou Diallo',
    email: 'amadou@yobbul.sn',
    role: 'super_admin' as const,
    twoFactorEnabled: true,
  },
  accessToken: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.test',

  pricingConfig: {
    baseFare: 500, costPerKm: 150, costPerMinute: 20, minimumFare: 800,
    surgePeak: 1.5, surgeRain: 1.3, surgeNight: 1.2,
    nightHourStart: 22, nightHourEnd: 6,
    platformFeePercent: 15, driverCommissionPercent: 80,
    cancellationFee: 200,
    peakHours: [{ start: '07:30', end: '09:00' }, { start: '17:00', end: '19:30' }],
  },

  aiConfig: {
    dispatchWeightRating: 0.4, dispatchWeightDistance: 0.3,
    dispatchWeightAcceptance: 0.2, dispatchWeightSpeed: 0.1,
    fraudScoreThreshold: 70, fraudAutoRejectThreshold: 90,
    dispatchTimeoutSeconds: 45, etaToleranceMinutes: 5,
    etaBaseAccuracyFactor: 0.85,
  },

  order: {
    id: 'ord-abc-001',
    clientId: 'cli-001', clientName: 'Fatou Sow',
    driverId: 'drv-001', driverName: 'Ibrahima Ba',
    status: 'delivered',
    pickupAddress: '5 Rue de Thiong, Dakar', dropoffAddress: '12 Av Cheikh Anta Diop',
    pickupLat: 14.6937, pickupLng: -17.4441,
    dropoffLat: 14.6928, dropoffLng: -17.4673,
    packageType: 'standard', finalPrice: 1200,
    paymentMethod: 'wave',
    timeline: [
      { status: 'pending',   occurredAt: '2024-01-15T10:00:00Z', actorName: null },
      { status: 'delivered', occurredAt: '2024-01-15T10:35:00Z', actorName: 'Ibrahima Ba' },
    ],
    photos: [], notes: [], refundedAmount: 0,
    createdAt: '2024-01-15T10:00:00Z',
  },

  driver: {
    id: 'drv-001', name: 'Ibrahima Ba', phone: '+221771234567',
    email: 'ibrahima@example.com', status: 'active', level: 'silver',
    vehicleType: 'moto', vehiclePlate: 'DK-1234-A',
    rating: 4.7, totalDeliveries: 312, acceptanceRate: 94,
    commissionRate: 80, documents: [],
    kycStatus: 'approved',
    createdAt: '2023-06-01T00:00:00Z',
  },

  kycEntry: {
    id: 'kyc-001', driverId: 'drv-002', driverName: 'Moussa Dieng',
    driverPhone: '+221769876543',
    status: 'pending', submittedAt: '2024-01-15T08:00:00Z',
    aiScore: 82,
    ocrData: { firstName: 'Moussa', lastName: 'Dieng', idNumber: 'SN-123456', expiryDate: '2028-01-01' },
    idFrontUrl: 'https://placehold.co/400x250', idBackUrl: 'https://placehold.co/400x250',
    selfieUrl: 'https://placehold.co/250x250',
  },

  ticket: {
    id: 'tkt-001', subject: 'Colis non reçu',
    type: 'delivery_issue', priority: 'high', status: 'open',
    senderType: 'client', senderId: 'cli-001',
    sender: { name: 'Fatou Sow', phone: '+221701234567', email: null, avatar: null, totalTickets: 2 },
    assignedTo: null, assignedToName: null,
    linkedOrder: { id: 'ord-abc-001', status: 'delivered', amount: 1200, paymentMethod: 'wave' },
    messages: [
      { id: 'msg-001', body: 'Mon colis n\'est pas arrivé.', senderType: 'client', senderName: 'Fatou Sow', isInternal: false, createdAt: '2024-01-15T10:00:00Z' },
    ],
    actions: [],
    createdAt: '2024-01-15T10:00:00Z',
    updatedAt: '2024-01-15T10:00:00Z',
  },

  financeKpis: {
    dailyRevenue: 245000, weeklyRevenue: 1430000, monthlyRevenue: 5820000,
    monthlyCommissions: 873000, monthlyPayouts: 4656000, monthlyRefunds: 120000,
    dailyDelta: 12.5, weeklyDelta: 8.3, monthlyDelta: 15.2,
  },
}

// ── Route mock factory ────────────────────────────────────────────────────────

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export function mockRoute(
  page: Page,
  method: Method,
  path: string,
  body: unknown,
  status = 200,
) {
  return page.route(`${API}${path}`, (route: Route) => {
    if (route.request().method() !== method) return route.continue()
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
}

// ── Auth mocks ────────────────────────────────────────────────────────────────

export async function mockAuthApis(page: Page) {
  await mockRoute(page, 'POST', '/auth/login', {
    token: FIXTURES.accessToken,
    expiresIn: 3600,
    user: FIXTURES.adminUser,
    needsTotpSetup: false,
  })
  await mockRoute(page, 'POST', '/auth/2fa/verify', {
    token: FIXTURES.accessToken,
    expiresIn: 3600,
  })
  await mockRoute(page, 'GET', '/auth/2fa/setup', {
    secret: 'JBSWY3DPEHPK3PXP',
    otpauthUri: 'otpauth://totp/Yobbul%20Admin:admin%40yobbul.sn?secret=JBSWY3DPEHPK3PXP&issuer=Yobbul%20Admin',
  })
  await mockRoute(page, 'POST', '/auth/2fa/setup/confirm', {
    recoveryCodes: ['AAAA-BBBB', 'CCCC-DDDD', 'EEEE-FFFF', 'GGGG-HHHH', 'IIII-JJJJ'],
  })
  await mockRoute(page, 'POST', '/auth/refresh', {
    token: FIXTURES.accessToken,
    expiresIn: 3600,
  })
  await mockRoute(page, 'GET', '/auth/me', FIXTURES.adminUser)
}

// ── Inject auth state bypassing login UI ──────────────────────────────────────
// Writes directly to localStorage (Zustand persist key) so tests can skip the
// login flow when testing non-auth scenarios.

export async function injectAuthState(page: Page) {
  await page.addInitScript((user) => {
    const state = { state: { user, isAuthenticated: true, needsTotpSetup: false }, version: 0 }
    localStorage.setItem('yobbul-admin-session', JSON.stringify(state))
  }, FIXTURES.adminUser)
}
