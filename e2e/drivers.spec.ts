/**
 * ADM-06  Liste livreurs : filtres (statut / niveau / véhicule / note min),
 *         profil livreur 4 onglets, suspension avec durée + justification
 */

import { test, expect } from '@playwright/test'
import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'

const driverList = {
  data: [FIXTURES.driver],
  total: 1,
}

const driverPerf = {
  stats: { rating: 4.7, onTimeRate: 92, acceptanceRate: 94, completionRate: 97, fraudScore: 5 },
  deliveryHistory: [],
  totalRatings: 120,
}

const driverMissions = { data: [], total: 0, monthlyTotal: 28 }

test.describe('ADM-06 — Livreurs', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', '/drivers', driverList)
    await mockRoute(page, 'GET', `/drivers/${FIXTURES.driver.id}`, FIXTURES.driver)
    await mockRoute(page, 'GET', `/drivers/${FIXTURES.driver.id}/performance`, driverPerf)
    await mockRoute(page, 'GET', `/drivers/${FIXTURES.driver.id}/missions`, driverMissions)
    await mockRoute(page, 'PATCH', `/drivers/${FIXTURES.driver.id}/status`, {
      ...FIXTURES.driver, status: 'suspended',
    })
  })

  test('liste : affiche nom, note, statut, niveau et type de véhicule', async ({ page }) => {
    await page.goto('/drivers')

    await expect(page.getByText('Ibrahima Ba')).toBeVisible()
    await expect(page.getByText(/4[.,]7/)).toBeVisible()
    await expect(page.getByText(/actif|active/i)).toBeVisible()
    await expect(page.getByText(/silver/i)).toBeVisible()
  })

  test('filtre par statut "active" → requête avec ?status=active', async ({ page }) => {
    let capturedUrl = ''
    await page.route('**/api/v1/admin/drivers**', (route) => {
      capturedUrl = route.request().url()
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(driverList) })
    })

    await page.goto('/drivers')
    const statusSelect = page.getByRole('combobox').first()
    await statusSelect.selectOption('active')

    await expect(() => expect(capturedUrl).toContain('status=active')).toPass()
  })

  test('lien vers la file KYC visible depuis la liste', async ({ page }) => {
    await mockRoute(page, 'GET', '/drivers/kyc', { data: [], total: 0 })
    await page.goto('/drivers')

    await page.getByRole('button', { name: /file kyc/i }).click()
    await expect(page).toHaveURL(/drivers\/kyc/)
  })

  test('profil livreur : onglet Informations affiche les données de base', async ({ page }) => {
    await page.goto(`/drivers/${FIXTURES.driver.id}`)

    await expect(page.getByText('Ibrahima Ba')).toBeVisible()
    await expect(page.getByText('+221771234567')).toBeVisible()
    await expect(page.getByText('DK-1234-A')).toBeVisible()
  })

  test('profil livreur : onglet Performance affiche le RadarChart + stats', async ({ page }) => {
    await page.goto(`/drivers/${FIXTURES.driver.id}`)

    await page.getByRole('button', { name: /^performance$/i }).click()

    await expect(page.getByText(/4[.,]7/)).toBeVisible()
    await expect(page.getByText(/94\s*%|taux.*acceptation/i)).toBeVisible()
    // Recharts RadarChart renders an SVG
    await expect(page.locator('svg')).toBeVisible()
  })

  test('profil livreur : onglet Gains affiche le total mensuel', async ({ page }) => {
    await page.goto(`/drivers/${FIXTURES.driver.id}`)

    await page.getByRole('button', { name: /^gains$/i }).click()
    await expect(page.getByText(/28|missions.*mois/i)).toBeVisible()
  })

  test('suspension : sélection durée + justification → appel PATCH /status', async ({ page }) => {
    let patchBody: Record<string, unknown> = {}
    await page.route(`**/api/v1/admin/drivers/${FIXTURES.driver.id}/status`, (route) => {
      route.request().postDataJSON().then((b: Record<string, unknown>) => { patchBody = b })
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...FIXTURES.driver, status: 'suspended' }) })
    })

    await page.goto(`/drivers/${FIXTURES.driver.id}`)

    // Open suspend dialog
    await page.getByRole('button', { name: /^suspendre$/i }).click()
    await expect(page.getByText(/durée/i)).toBeVisible()

    // Choose 7 days
    await page.getByText(/7 jours/i).click()
    await page.getByPlaceholder(/décrivez la raison/i).fill('Comportement inapproprié signalé par 3 clients.')
    await page.getByRole('button', { name: /confirmer|suspendre/i }).click()

    await expect(() => {
      expect(patchBody.status).toBe('suspended')
    }).toPass()
    await expect(page.getByText(/suspendu/i)).toBeVisible()
  })
})
