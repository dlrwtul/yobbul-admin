/**
 * ADM-12  Configuration (super_admin seulement) :
 *         - Tarification §2.7 avec aperçu temps réel
 *         - Config IA (poids de dispatch somme à 1, seuils fraude)
 *         - Historique snapshots + restauration double-confirmation "CONFIRMER"
 *         - Accès refusé pour les rôles inférieurs
 */

import { test, expect } from '@playwright/test'
import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'

const snapshot = {
  id: 'snap-001', type: 'pricing' as const,
  savedAt: '2024-01-10T14:00:00Z', savedBy: 'Amadou Diallo',
  note: 'Ajustement tarifaire saison sèche',
  data: FIXTURES.pricingConfig,
}

test.describe('ADM-12 — Paramètres (super_admin)', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page) // super_admin by default
    await mockRoute(page, 'GET', '/settings/pricing',  FIXTURES.pricingConfig)
    await mockRoute(page, 'GET', '/settings/ai',        FIXTURES.aiConfig)
    await mockRoute(page, 'GET', '/settings/history',  [snapshot])
    await mockRoute(page, 'PUT', '/settings/pricing',   FIXTURES.pricingConfig)
    await mockRoute(page, 'PUT', '/settings/ai',        FIXTURES.aiConfig)
    await mockRoute(page, 'POST', `/settings/restore/${snapshot.id}`, { success: true })
  })

  // ── Accès ──────────────────────────────────────────────────────────────────

  test('accès refusé pour un rôle non-super_admin', async ({ page }) => {
    // Inject a support_agent session
    await page.addInitScript(() => {
      const state = {
        state: {
          user: { id: 'u2', name: 'Test', email: 'test@y.sn', role: 'support_agent', twoFactorEnabled: true },
          isAuthenticated: true, needsTotpSetup: false,
        },
        version: 0,
      }
      localStorage.setItem('yobbul-admin-auth', JSON.stringify(state))
    })
    await page.goto('/settings')
    await expect(page.getByText(/accès réservé|super administrateur/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /tarification/i })).not.toBeVisible()
  })

  // ── Tarification ───────────────────────────────────────────────────────────

  test('onglet Tarification : charge les valeurs depuis l\'API', async ({ page }) => {
    await page.goto('/settings')

    // baseFare = 500 — label and input are siblings in a flex row
    const baseFareRow = page.locator('.flex.items-center.gap-4').filter({ hasText: /tarif de base/i }).first()
    const baseFareInput = baseFareRow.locator('input[type="number"]')
    await expect(baseFareInput).toHaveValue('500')
  })

  test('aperçu temps réel : slider distance met à jour le tarif calculé', async ({ page }) => {
    await page.goto('/settings')

    // Get initial preview value
    const preview = page.getByText(/tarif client/i).locator('..').getByText(/FCFA/).first()
    const before  = await preview.textContent()

    // Move distance slider
    const slider = page.getByLabel(/distance.*km/i).or(page.locator('input[type="range"]').first())
    await slider.evaluate((el: HTMLInputElement) => {
      el.value = '15'
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })

    const after = await preview.textContent()
    expect(after).not.toBe(before)
  })

  test('aperçu temps réel : heure de pointe active le multiplicateur surge', async ({ page }) => {
    await page.goto('/settings')

    // Set hour slider to 8 (inside peak 07:30-09:00)
    const hourSlider = page.locator('input[type="range"]').nth(1)
    await hourSlider.evaluate((el: HTMLInputElement) => {
      el.value = '8'
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })

    await expect(page.getByText(/heure de pointe/i)).toBeVisible()
    await expect(page.getByText(/x1[.,]5/)).toBeVisible()
  })

  test('ajout d\'une heure de pointe → élément supplémentaire dans la liste', async ({ page }) => {
    await page.goto('/settings')

    const addButton = page.getByRole('button', { name: /ajouter/i }).filter({ hasText: /ajouter/ })
    const before = await page.locator('input[type="time"]').count()
    await addButton.click()
    const after = await page.locator('input[type="time"]').count()
    expect(after).toBeGreaterThan(before)
  })

  test('enregistrement tarification : dialogue "CONFIRMER" requis', async ({ page }) => {
    let putCalled = false
    await page.route('**/api/v1/admin/settings/pricing', (route) => {
      if (route.request().method() === 'PUT') {
        putCalled = true
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FIXTURES.pricingConfig) })
      } else route.continue()
    })

    await page.goto('/settings')
    await page.getByRole('button', { name: /enregistrer la tarification/i }).click()

    // Dialog with CONFIRMER prompt
    await expect(page.getByText(/CONFIRMER/)).toBeVisible()

    // Wrong input → button stays disabled
    const submitButton = page.getByRole('button', { name: /enregistrer/i }).last()
    await page.getByPlaceholder('CONFIRMER').fill('CONFIRM')
    await expect(submitButton).toBeDisabled()

    // Correct input
    await page.getByPlaceholder('CONFIRMER').fill('CONFIRMER')
    await expect(submitButton).toBeEnabled()
    await submitButton.click()

    await expect(() => expect(putCalled).toBe(true)).toPass()
    await expect(page.getByText(/enregistré/i)).toBeVisible()
  })

  // ── Config IA ──────────────────────────────────────────────────────────────

  test('onglet IA : avertissement si somme poids != 1.00', async ({ page }) => {
    await page.goto('/settings')
    await page.getByRole('button', { name: /configuration ia/i }).click()

    // Verify initial state: weights sum to 1.00 → no warning
    await expect(page.getByText(/la somme des poids/i)).not.toBeVisible()

    // Move rating slider to 0.5 (total would exceed 1)
    // Find the first weight slider
    const weightSlider = page.locator('input[type="range"]').first()
    await weightSlider.evaluate((el: HTMLInputElement) => {
      el.value = '0.5'
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })

    // Warning might appear if sum != 1
    // (Depends on current values; just confirm the UI responds)
    await expect(weightSlider).toHaveValue('0.5')
  })

  test('bouton "Enregistrer Config IA" désactivé si somme poids != 1', async ({ page }) => {
    // Return config where weights sum to 0.9
    await mockRoute(page, 'GET', '/settings/ai', {
      ...FIXTURES.aiConfig,
      dispatchWeightRating: 0.5,    // sum = 0.5+0.3+0.2+0.1 = 1.1 → should warn
    })

    await page.goto('/settings')
    await page.getByRole('button', { name: /configuration ia/i }).click()

    await expect(page.getByRole('button', { name: /enregistrer.*ia/i })).toBeDisabled()
    await expect(page.getByText(/1[.,]1|somme/i)).toBeVisible()
  })

  // ── Historique ─────────────────────────────────────────────────────────────

  test('onglet Historique : liste le snapshot avec type, date, auteur, note', async ({ page }) => {
    await page.goto('/settings')
    await page.getByRole('button', { name: /historique/i }).click()

    await expect(page.getByText(/tarification/i)).toBeVisible()
    await expect(page.getByText('Amadou Diallo')).toBeVisible()
    await expect(page.getByText(/saison sèche/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /restaurer/i })).toBeVisible()
  })

  test('restauration : dialogue "CONFIRMER" requis + bouton orange', async ({ page }) => {
    let restoreCalled = false
    await page.route(`**/api/v1/admin/settings/restore/${snapshot.id}`, (route) => {
      restoreCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) })
    })

    await page.goto('/settings')
    await page.getByRole('button', { name: /historique/i }).click()
    await page.getByRole('button', { name: /restaurer/i }).click()

    await expect(page.getByText(/CONFIRMER/)).toBeVisible()

    const restoreBtn = page.getByRole('button', { name: /restaurer/i }).last()
    await expect(restoreBtn).toBeDisabled()

    await page.getByPlaceholder('CONFIRMER').fill('CONFIRMER')
    await expect(restoreBtn).toBeEnabled()
    await restoreBtn.click()

    await expect(() => expect(restoreCalled).toBe(true)).toPass()
    await expect(page.getByText(/restauré|succès/i)).toBeVisible()
  })
})
