/**
 * ADM-04  Liste des commandes : pagination côté serveur, filtres multi-statut, export XLSX
 * ADM-05  Détail commande : timeline, photos, remboursement, note opérateur
 */

import { test, expect } from '@playwright/test'
import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'
import path from 'path'

const makeOrderList = (overrides: Record<string, unknown>[] = []) => ({
  data: [
    FIXTURES.order,
    ...overrides.map((o) => ({ ...FIXTURES.order, ...o })),
  ],
  total: 1 + overrides.length,
})

test.describe('ADM-04 — Liste des commandes', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', '/orders', makeOrderList())
  })

  test('affiche le tableau paginé avec les colonnes attendues', async ({ page }) => {
    await page.goto('/orders')

    await expect(page.getByRole('columnheader', { name: /^id$/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /^statut$/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /^client$/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /^livreur$/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /^montant$/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /créée le/i })).toBeVisible()

    // At least one data row visible
    await expect(page.getByText('Fatou Sow')).toBeVisible()
  })

  test('filtre par statut "delivered" → requête avec ?status=delivered', async ({ page }) => {
    let capturedUrl = ''
    await page.route('**/api/v1/admin/orders**', (route) => {
      capturedUrl = route.request().url()
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(makeOrderList()) })
    })

    await page.goto('/orders')
    await page.getByText(/tous les statuts|filtrer/i).first().click()
    await page.getByText(/livré|delivered/i).click()

    await expect(() => {
      expect(capturedUrl).toContain('status')
    }).toPass()
  })

  test('la recherche attend 300 ms avant de déclencher la requête', async ({ page }) => {
    const calls: number[] = []
    await page.route('**/api/v1/admin/orders**', (route) => {
      calls.push(Date.now())
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(makeOrderList()) })
    })

    await page.goto('/orders')
    const initialCalls = calls.length

    const searchInput = page.getByPlaceholder(/rechercher|id.*client/i).first()
    await searchInput.fill('ord')

    // Should NOT immediately fire
    await page.waitForTimeout(100)
    expect(calls.length).toBe(initialCalls)

    // Should fire after debounce
    await page.waitForTimeout(350)
    expect(calls.length).toBeGreaterThan(initialCalls)
  })

  test('ADM-04 — export XLSX déclenche le téléchargement', async ({ page }) => {
    await mockRoute(page, 'GET', '/orders', makeOrderList())
    await page.goto('/orders')

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /exporter|xlsx/i }).click(),
    ])

    expect(download.suggestedFilename()).toMatch(/\.xlsx$/)
  })

  test('pagination : bouton "Suivant" incrémente la page et recharge', async ({ page }) => {
    // 60 orders → 2 pages of 50
    await page.route('**/api/v1/admin/orders**', (route) => {
      const url = new URL(route.request().url())
      const pg  = parseInt(url.searchParams.get('page') ?? '1')
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [FIXTURES.order], total: 60, page: pg }),
      })
    })

    await page.goto('/orders')
    await page.getByRole('button', { name: /suivante/i }).click()
    await expect(page.getByText(/2\s*\/\s*2/)).toBeVisible()
  })
})

// ── ADM-05 ────────────────────────────────────────────────────────────────────

test.describe('ADM-05 — Détail commande', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', '/orders', makeOrderList())
    await mockRoute(page, 'GET', `/orders/${FIXTURES.order.id}`, FIXTURES.order)
    await mockRoute(page, 'POST', `/orders/${FIXTURES.order.id}/refund`, {
      ...FIXTURES.order, refundedAmount: 1200,
    })
    await mockRoute(page, 'POST', `/orders/${FIXTURES.order.id}/notes`, {
      id: 'note-001', body: 'RAS', createdAt: new Date().toISOString(),
    })
  })

  test('ouvre le modal de détail depuis la liste', async ({ page }) => {
    await page.goto('/orders')
    await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()

    // Modal or detail panel opens
    await expect(page.getByText('Fatou Sow')).toBeVisible()
    await expect(page.getByText('Ibrahima Ba')).toBeVisible()
    await expect(page.getByText(/1\s*200.*FCFA/)).toBeVisible()
  })

  test('timeline affiche les étapes de la commande', async ({ page }) => {
    await page.goto('/orders')
    await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()

    await expect(page.getByText(/en attente|pending/i)).toBeVisible()
    await expect(page.getByText(/livré|delivered/i)).toBeVisible()
  })

  test('dialogue de remboursement : saisie montant + raison → appel API', async ({ page }) => {
    let refundCalled = false
    await page.route(`**/api/v1/admin/orders/${FIXTURES.order.id}/refund`, (route) => {
      refundCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...FIXTURES.order, refundedAmount: 1200 }) })
    })

    await page.goto('/orders')
    await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()

    // Open refund dialog
    await page.getByRole('button', { name: /rembourser/i }).click()
    await expect(page.getByText(/montant.*remboursement|rembourser/i)).toBeVisible()

    // Montant input in the refund dialog (label is a sibling, not a for-linked label)
    await page.locator('input[type="number"]').first().fill('1200')
    await page.getByRole('button', { name: /confirmer le remboursement/i }).click()

    await expect(() => expect(refundCalled).toBe(true)).toPass()
    await expect(page.getByText(/remboursement initié avec succès/i)).toBeVisible()
  })

  test('ajout d\'une note opérateur', async ({ page }) => {
    let noteCalled = false
    await page.route(`**/api/v1/admin/orders/${FIXTURES.order.id}/notes`, (route) => {
      noteCalled = true
      route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: 'note-001', body: 'RAS', createdAt: new Date().toISOString() }) })
    })

    await page.goto('/orders')
    await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()

    await page.getByPlaceholder(/ajouter une note interne/i).fill('RAS')
    await page.getByRole('button', { name: /envoyer/i }).click()

    await expect(() => expect(noteCalled).toBe(true)).toPass()
  })
})
