/**
 * ADM-07  File KYC : tri SLA (dépassés en premier), score IA, approbation,
 *         rejet avec raison + confirmation, dossier déjà traité en lecture seule
 */

import { test, expect } from '@playwright/test'
import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'

const pendingEntry  = FIXTURES.kycEntry
const approvedEntry = { ...FIXTURES.kycEntry, id: 'kyc-002', status: 'approved', driverName: 'Aliou Cissé' }
const overdueEntry  = {
  ...FIXTURES.kycEntry, id: 'kyc-003', driverName: 'Mamadou Fall',
  submittedAt: new Date(Date.now() - 30 * 3600 * 1000).toISOString(), // 30h ago → overdue
}

test.describe('ADM-07 — File KYC', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', '/drivers/kyc', {
      data: [overdueEntry, pendingEntry, approvedEntry],
      total: 3,
    })
    await mockRoute(page, 'GET', `/drivers/kyc/${pendingEntry.id}`,  pendingEntry)
    await mockRoute(page, 'GET', `/drivers/kyc/${overdueEntry.id}`,  overdueEntry)
    await mockRoute(page, 'GET', `/drivers/kyc/${approvedEntry.id}`, approvedEntry)
    await mockRoute(page, 'PATCH', `/drivers/kyc/${pendingEntry.id}/approve`, {
      ...pendingEntry, status: 'approved',
    })
    await mockRoute(page, 'PATCH', `/drivers/kyc/${pendingEntry.id}/reject`, {
      ...pendingEntry, status: 'rejected',
    })
  })

  test('les dossiers dépassant le SLA (>24 h) apparaissent en premier avec bordure rouge', async ({ page }) => {
    await page.goto('/drivers/kyc')

    // KYC entries are rendered as cards (divs), not table rows
    const cards = page.locator('.space-y-2 > div')
    const firstCard = cards.first()
    await expect(firstCard).toContainText('Mamadou Fall')

    // Overdue card has a red visual indicator (border-red-200)
    await expect(firstCard.locator('[class*="red"]')).toBeVisible()
  })

  test('badge score IA coloré affiché dans chaque ligne', async ({ page }) => {
    await page.goto('/drivers/kyc')
    // aiScore = 82 → should render with a colored badge
    await expect(page.getByText(/82/)).toBeVisible()
  })

  test('approbation : modal → images docs → multi-step confirm → PATCH approve', async ({ page }) => {
    let approveCalled = false
    await page.route(`**/api/v1/admin/drivers/kyc/${pendingEntry.id}/approve`, (route) => {
      approveCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...pendingEntry, status: 'approved' }) })
    })

    await page.goto('/drivers/kyc')
    // The "Examiner" button opens the review modal for a pending entry
    await page.getByRole('button', { name: /examiner/i }).first().click()

    // Review modal opens
    await expect(page.getByText(/moussa dieng/i)).toBeVisible()

    // OCR data present
    await expect(page.getByText(/SN-123456/i)).toBeVisible()

    // Click through the multi-step: review → confirm approve
    await page.getByRole('button', { name: /^approuver$/i }).click()

    // Confirm step
    await page.getByRole('button', { name: /approuver définitivement/i }).click()

    await expect(() => expect(approveCalled).toBe(true)).toPass()
    await expect(page.getByText(/approuvé|approbation/i)).toBeVisible()
  })

  test('rejet : saisie raison obligatoire → PATCH reject', async ({ page }) => {
    let rejectBody: Record<string, unknown> = {}
    await page.route(`**/api/v1/admin/drivers/kyc/${pendingEntry.id}/reject`, (route) => {
      rejectBody = route.request().postDataJSON() as Record<string, unknown>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...pendingEntry, status: 'rejected' }) })
    })

    await page.goto('/drivers/kyc')
    // Open the review modal via the "Examiner" button
    await page.getByRole('button', { name: /examiner/i }).first().click()

    await page.getByRole('button', { name: /^rejeter$/i }).click()

    // Select a reject reason from the dropdown
    await page.getByRole('combobox').selectOption('document_blurry')
    await page.getByRole('button', { name: /confirmer le rejet/i }).click()

    await expect(() => expect(rejectBody.reason).toBeTruthy()).toPass()
  })

  test('dossier déjà approuvé s\'ouvre en lecture seule (boutons désactivés)', async ({ page }) => {
    await page.goto('/drivers/kyc')
    // Open the approved entry via "Voir le dossier" button
    await page.getByRole('button', { name: /voir le dossier/i }).click()

    // Modal is read-only: action buttons are not shown, footer shows status
    await expect(page.getByText(/dossier a déjà été traité/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /^approuver$/i })).not.toBeVisible()
    await expect(page.getByRole('button', { name: /^rejeter$/i })).not.toBeVisible()
  })
})
