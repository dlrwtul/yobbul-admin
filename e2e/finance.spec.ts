/**
 * ADM-10  Finance : KPIs, graphique 30 j, transactions (filtres + export XLSX),
 *         virements individuels et "Virer tout"
 * ADM-11  Codes promo : création (6 champs), désactivation, pagination
 */

import { test, expect } from '@playwright/test'
import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'

const revenueChart = Array.from({ length: 30 }, (_, i) => ({
  date: new Date(Date.now() - (29 - i) * 86400 * 1000).toISOString().slice(0, 10),
  revenue:     100000 + Math.random() * 50000,
  commissions:  15000 + Math.random() * 5000,
}))

const transaction = {
  id: 'tx-001', type: 'order_payment' as const, status: 'success' as const,
  amount: 1200, paymentMethod: 'wave' as const,
  reference: 'WAV-20240115-001',
  clientId: 'cli-001', clientName: 'Fatou Sow',
  driverId: 'drv-001', driverName: 'Ibrahima Ba',
  createdAt: '2024-01-15T10:35:00Z',
}

const pendingPayout = {
  driverId: 'drv-001', driverName: 'Ibrahima Ba',
  driverPhone: '+221771234567',
  balance: 5000, lastPayoutAt: null, payoutStatus: 'idle' as const,
}

const promo = {
  id: 'prm-001', code: 'BIENVENUE20',
  type: 'percent' as const, value: 20,
  usageLimit: 100, usageCount: 42,
  conversionRate: 0.65,
  expiresAt: '2024-12-31', targeting: 'new_users' as const,
  active: true, createdAt: '2024-01-01T00:00:00Z',
}

test.describe('ADM-10 — Finances', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', '/finance/kpis',              FIXTURES.financeKpis)
    await mockRoute(page, 'GET', '/finance/revenue-chart',     revenueChart)
    await mockRoute(page, 'GET', '/finance/transactions',      { data: [transaction], total: 1 })
    await mockRoute(page, 'GET', '/finance/payouts/pending',   [pendingPayout])
    await mockRoute(page, 'POST', '/finance/payouts/trigger',  { status: 'pending' })
    await mockRoute(page, 'POST', '/finance/payouts/trigger-all', { triggered: 1 })
    await mockRoute(page, 'GET', '/finance/promos',            { data: [promo], total: 1 })
    await mockRoute(page, 'POST', '/finance/promos',           { ...promo, id: 'prm-002', code: 'NOEL30' })
    await mockRoute(page, 'PATCH', `/finance/promos/${promo.id}/disable`, {})
  })

  test('onglet Vue d\'ensemble : 6 KPI cards avec valeurs formatées', async ({ page }) => {
    await page.goto('/finance')

    await expect(page.getByText(/245.*000/)).toBeVisible()   // dailyRevenue
    await expect(page.getByText(/5.*820.*000/)).toBeVisible() // monthlyRevenue
    await expect(page.getByText(/FCFA/i).first()).toBeVisible()
  })

  test('graphique Recharts LineChart rendu avec axes', async ({ page }) => {
    await page.goto('/finance')
    await expect(page.locator('svg').first()).toBeVisible()
  })

  test('deltas positifs en vert, négatifs en rouge', async ({ page }) => {
    await mockRoute(page, 'GET', '/finance/kpis', {
      ...FIXTURES.financeKpis,
      dailyDelta: -5.2,
    })
    await page.goto('/finance')
    await expect(page.getByText(/-5[.,]2\s*%/)).toBeVisible()
    // Negative delta cell has red color class
    const cell = page.getByText(/-5[.,]2\s*%/)
    await expect(cell).toHaveClass(/red|error/)
  })

  test('onglet Transactions : colonnes référence, type, statut, montant', async ({ page }) => {
    await page.goto('/finance')
    await page.getByRole('button', { name: /transactions/i }).click()

    await expect(page.getByText('WAV-20240115-001')).toBeVisible()
    await expect(page.getByText(/paiement commande/i)).toBeVisible()
    await expect(page.getByText(/succès/i)).toBeVisible()
    await expect(page.getByText(/1.*200.*FCFA/)).toBeVisible()
  })

  test('filtre par type → requête avec ?type=order_payment', async ({ page }) => {
    let capturedUrl = ''
    await page.route('**/api/v1/admin/finance/transactions**', (route) => {
      capturedUrl = route.request().url()
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [transaction], total: 1 }) })
    })

    await page.goto('/finance')
    await page.getByRole('button', { name: /transactions/i }).click()
    await page.locator('label').filter({ hasText: /^type$/i }).locator('..').getByRole('combobox').selectOption('order_payment')

    await expect(() => expect(capturedUrl).toContain('type=order_payment')).toPass()
  })

  test('export XLSX déclenche le téléchargement', async ({ page }) => {
    await page.goto('/finance')
    await page.getByRole('button', { name: /transactions/i }).click()

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /exporter/i }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/transactions.*\.xlsx$/)
  })

  test('onglet Virements : livreurs éligibles (solde ≥ 2000 FCFA) affichés', async ({ page }) => {
    await page.goto('/finance')
    await page.getByRole('button', { name: /virements/i }).click()

    await expect(page.getByText('Ibrahima Ba')).toBeVisible()
    await expect(page.getByText(/5.*000.*FCFA/)).toBeVisible()
  })

  test('virement individuel → POST /payouts/trigger avec driverId', async ({ page }) => {
    let triggerBody: Record<string, unknown> = {}
    await page.route('**/api/v1/admin/finance/payouts/trigger', (route) => {
      triggerBody = route.request().postDataJSON() as Record<string, unknown>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'pending' }) })
    })

    await page.goto('/finance')
    await page.getByRole('button', { name: /virements/i }).click()
    await page.getByRole('button', { name: /^virer$/i }).first().click()

    await expect(() => expect(triggerBody.driverId).toBe('drv-001')).toPass()
  })

  test('Virer tout : dialogue de confirmation → POST trigger-all', async ({ page }) => {
    let triggerAllCalled = false
    await page.route('**/api/v1/admin/finance/payouts/trigger-all', (route) => {
      triggerAllCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ triggered: 1 }) })
    })

    await page.goto('/finance')
    await page.getByRole('button', { name: /virements/i }).click()
    await page.getByRole('button', { name: /virer tout/i }).click()

    // Confirmation dialog
    await expect(page.getByText(/irréversible|confirmer/i)).toBeVisible()
    await page.getByRole('button', { name: /confirmer/i }).click()

    await expect(() => expect(triggerAllCalled).toBe(true)).toPass()
    await expect(page.getByText(/1 virement.*déclenché/i)).toBeVisible()
  })
})

// ── ADM-11 ────────────────────────────────────────────────────────────────────

test.describe('ADM-11 — Codes promo', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', '/finance/kpis',    FIXTURES.financeKpis)
    await mockRoute(page, 'GET', '/finance/revenue-chart', [])
    await mockRoute(page, 'GET', '/finance/promos',  { data: [promo], total: 1 })
    await mockRoute(page, 'POST', '/finance/promos', { ...promo, id: 'prm-002', code: 'NOEL30', value: 30, type: 'percent', active: true, createdAt: new Date().toISOString(), usageCount: 0, conversionRate: 0, expiresAt: null, targeting: 'all', usageLimit: null })
    await mockRoute(page, 'PATCH', `/finance/promos/${promo.id}/disable`, {})
  })

  test('liste les codes promo avec code, type, valeur, taux de conversion', async ({ page }) => {
    await page.goto('/finance')
    await page.getByRole('button', { name: /codes promo/i }).click()

    await expect(page.getByText('BIENVENUE20')).toBeVisible()
    await expect(page.getByText(/20\s*%/)).toBeVisible()
    await expect(page.getByText(/42/)).toBeVisible() // usageCount
    await expect(page.getByText(/65/)).toBeVisible() // conversionRate
  })

  test('formulaire de création : 6 champs → POST /promos', async ({ page }) => {
    let createBody: Record<string, unknown> = {}
    await page.route('**/api/v1/admin/finance/promos', (route) => {
      if (route.request().method() === 'POST') {
        createBody = route.request().postDataJSON() as Record<string, unknown>
        route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ...promo, id: 'prm-002', code: 'NOEL30' }) })
      } else {
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [promo], total: 1 }) })
      }
    })

    await page.goto('/finance')
    await page.getByRole('button', { name: /codes promo/i }).click()
    await page.getByRole('button', { name: /nouveau code/i }).click()

    // Fill the 6 fields
    await page.getByPlaceholder(/EX: BIENVENUE20/i).fill('NOEL30')
    await page.locator('label').filter({ hasText: /^type$/i }).locator('..').getByRole('combobox').selectOption('percent')
    await page.locator('label').filter({ hasText: /^valeur/i }).locator('..').locator('input[type="number"]').fill('30')
    await page.locator('label').filter({ hasText: /limite/i }).locator('..').locator('input[type="number"]').fill('200')
    await page.locator('label').filter({ hasText: /expiration/i }).locator('..').locator('input[type="date"]').fill('2024-12-31')
    await page.locator('label').filter({ hasText: /ciblage/i }).locator('..').getByRole('combobox').selectOption('all')

    await page.getByRole('button', { name: /^créer$/i }).click()

    await expect(() => {
      expect(createBody.code).toBe('NOEL30')
      expect(createBody.value).toBe(30)
      expect(createBody.type).toBe('percent')
    }).toPass()
    await expect(page.getByText(/créé/i)).toBeVisible()
  })

  test('validation : bouton Créer désactivé si code vide', async ({ page }) => {
    await page.goto('/finance')
    await page.getByRole('button', { name: /codes promo/i }).click()
    await page.getByRole('button', { name: /nouveau code/i }).click()

    // Fill value but not code
    await page.locator('label').filter({ hasText: /^valeur/i }).locator('..').locator('input[type="number"]').fill('20')
    await expect(page.getByRole('button', { name: /^créer$/i })).toBeDisabled()
  })

  test('désactivation d\'un code actif → PATCH /disable + badge "Désactivé"', async ({ page }) => {
    let disableCalled = false
    await page.route(`**/api/v1/admin/finance/promos/${promo.id}/disable`, (route) => {
      disableCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
    })
    // After disable, return inactive promo
    await page.route('**/api/v1/admin/finance/promos**', (route) => {
      if (route.request().method() === 'GET') {
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ ...promo, active: false }], total: 1 }) })
      } else route.continue()
    })

    await page.goto('/finance')
    await page.getByRole('button', { name: /codes promo/i }).click()
    await page.getByRole('button', { name: /désactiver/i }).first().click()

    await expect(() => expect(disableCalled).toBe(true)).toPass()
    await expect(page.getByText(/désactivé/i)).toBeVisible()
  })
})
