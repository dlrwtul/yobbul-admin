/**
 * ADM-08  Liste tickets : badge "urgent non-assignés", indicateur SLA >2 h,
 *         colonnes et filtres
 * ADM-09  Détail ticket : envoi réponse, macros, suggestions IA, escalade,
 *         crédit client, mise à jour statut/priorité/agent inline
 */

import { test, expect } from '@playwright/test'
import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'

const ticket    = FIXTURES.ticket
const agentList = [{ id: 'agt-001', name: 'Seydou Ndiaye' }]

const overdueTicket = {
  ...ticket,
  id:         'tkt-002',
  priority:   'urgent',
  assignedTo: null,
  createdAt:  new Date(Date.now() - 3 * 3600 * 1000).toISOString(), // 3h ago
}

test.describe('ADM-08 — Liste tickets', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', '/tickets', {
      data: [ticket, overdueTicket],
      total: 2,
    })
    await mockRoute(page, 'GET', '/tickets/urgent-unassigned-count', { count: 2 })
  })

  test('tableau affiche les colonnes attendues', async ({ page }) => {
    await page.goto('/support')

    await expect(page.getByRole('columnheader', { name: /sujet/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /priorité/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /statut/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /type/i })).toBeVisible()
    await expect(page.getByRole('columnheader', { name: /sla|délai/i })).toBeVisible()
  })

  test('badge urgent non-assignés dans la sidebar avec animation', async ({ page }) => {
    await page.goto('/support')

    // Badge in the sidebar navigation
    const badge = page.getByText('2').first()
    await expect(badge).toBeVisible()
    await expect(badge.locator('..').or(badge)).toHaveClass(/pulse|animate/)
  })

  test('ligne dépassant SLA de 2 h affiche indicateur rouge', async ({ page }) => {
    await page.goto('/support')
    // The overdue row should show a red SLA cell
    const overdueRow = page.getByRole('row').filter({ hasText: /urgent/ }).first()
    await expect(overdueRow.locator('[class*="red"], [class*="error"]').first()).toBeVisible()
  })

  test('filtre par priorité "urgent" → requête avec ?priority=urgent', async ({ page }) => {
    let capturedUrl = ''
    await page.route('**/api/v1/admin/tickets**', (route) => {
      capturedUrl = route.request().url()
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [ticket], total: 1 }) })
    })

    await page.goto('/support')
    await page.getByRole('combobox').first().selectOption('urgent')

    await expect(() => expect(capturedUrl).toContain('priority=urgent')).toPass()
  })
})

// ── ADM-09 ────────────────────────────────────────────────────────────────────

test.describe('ADM-09 — Détail ticket', () => {
  test.beforeEach(async ({ page }) => {
    await injectAuthState(page)
    await mockRoute(page, 'GET', `/tickets/${ticket.id}`, ticket)
    await mockRoute(page, 'GET', '/tickets/agents', agentList)
    await mockRoute(page, 'POST', `/tickets/${ticket.id}/messages`, {
      id: 'msg-002', body: 'Nous allons investiguer.', senderType: 'agent',
      senderName: 'Amadou Diallo', isInternal: false, createdAt: new Date().toISOString(),
    })
    await mockRoute(page, 'POST', `/tickets/${ticket.id}/escalate`, { ...ticket, priority: 'urgent' })
    await mockRoute(page, 'POST', `/tickets/${ticket.id}/credit`, { ...ticket })
    await mockRoute(page, 'PATCH', `/tickets/${ticket.id}/status`, { ...ticket, status: 'in_progress' })
    await mockRoute(page, 'PATCH', `/tickets/${ticket.id}/priority`, { ...ticket, priority: 'normal' })
    await mockRoute(page, 'PATCH', `/tickets/${ticket.id}/assign`, { ...ticket, assignedTo: 'agt-001', assignedToName: 'Seydou Ndiaye' })
    await mockRoute(page, 'GET', `/tickets/${ticket.id}/ai-suggestions`, {
      suggestions: ['Je comprends votre frustration.', 'Nous allons traiter votre demande.', 'Pouvez-vous préciser le problème ?'],
    })
  })

  test('affiche les bulles de conversation et l\'info expéditeur', async ({ page }) => {
    await page.goto(`/support/${ticket.id}`)

    await expect(page.getByText('Fatou Sow')).toBeVisible()
    await expect(page.getByText(/mon colis n'est pas arrivé/i)).toBeVisible()
    // Linked order section
    await expect(page.getByText(/commande liée/i)).toBeVisible()
  })

  test('envoi d\'une réponse → bulle apparaît dans la conversation', async ({ page }) => {
    await page.goto(`/support/${ticket.id}`)

    const textarea = page.getByPlaceholder(/votre réponse au client/i)
    await textarea.fill('Nous allons investiguer.')
    await page.getByRole('button', { name: /envoyer la réponse/i }).click()

    await expect(page.getByText('Nous allons investiguer.')).toBeVisible()
  })

  test('Ctrl+Enter dans la zone de texte envoie le message', async ({ page }) => {
    let messageSent = false
    await page.route(`**/api/v1/admin/tickets/${ticket.id}/messages`, (route) => {
      messageSent = true
      route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: 'msg-002', body: 'Via Ctrl+Enter', senderType: 'agent', senderName: 'Amadou', isInternal: false, createdAt: new Date().toISOString() }) })
    })

    await page.goto(`/support/${ticket.id}`)
    const textarea = page.getByPlaceholder(/votre réponse au client/i)
    await textarea.fill('Via Ctrl+Enter')
    await textarea.press('Control+Enter')

    await expect(() => expect(messageSent).toBe(true)).toPass()
  })

  test('macros : sélection insère le texte dans la zone de réponse', async ({ page }) => {
    await page.goto(`/support/${ticket.id}`)

    await page.getByRole('button', { name: /macros/i }).click()
    // Macro items are buttons in a dropdown, not role="option"
    await page.getByRole('button').filter({ hasText: /accusé de réception|enquête|remboursement initié/i }).first().click()

    const textarea = page.getByPlaceholder(/votre réponse au client/i)
    const value = await textarea.inputValue()
    expect(value.trim().length).toBeGreaterThan(0)
  })

  test('suggestions IA affichent 3 boutons et inserent le texte', async ({ page }) => {
    await page.goto(`/support/${ticket.id}`)

    await page.getByRole('button', { name: /suggestions ia/i }).click()
    const suggButtons = page.getByRole('button').filter({ hasText: /je comprends|nous allons|pouvez-vous/i })
    await expect(suggButtons).toHaveCount(3)

    await suggButtons.first().click()
    const textarea = page.getByPlaceholder(/votre réponse au client/i)
    await expect(textarea).toHaveValue(/je comprends/i)
  })

  test('escalade : motif obligatoire → POST escalate', async ({ page }) => {
    let escalateCalled = false
    await page.route(`**/api/v1/admin/tickets/${ticket.id}/escalate`, (route) => {
      escalateCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...ticket, priority: 'urgent' }) })
    })

    await page.goto(`/support/${ticket.id}`)
    await page.getByRole('button', { name: /escalader/i }).click()
    await expect(page.getByText(/motif d'escalade/i)).toBeVisible()

    // Submit without note → button stays disabled
    await expect(page.getByRole('button', { name: /^escalader$/i }).last()).toBeDisabled()

    await page.getByPlaceholder(/décrivez pourquoi ce ticket/i).fill('Situation nécessitant intervention senior.')
    await page.getByRole('button', { name: /^escalader$/i }).last().click()

    await expect(() => expect(escalateCalled).toBe(true)).toPass()
  })

  test('crédit client : montant + note → POST credit', async ({ page }) => {
    let creditBody: Record<string, unknown> = {}
    await page.route(`**/api/v1/admin/tickets/${ticket.id}/credit`, (route) => {
      creditBody = route.request().postDataJSON() as Record<string, unknown>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ticket) })
    })

    await page.goto(`/support/${ticket.id}`)
    await page.getByRole('button', { name: /créditer/i }).click()

    // CreditDialog fields — labels are not for-linked, target by container
    await page.locator('input[type="number"]').fill('500')
    await page.locator('textarea').fill('Geste commercial')
    await page.getByRole('button', { name: /^créditer$/i }).last().click()

    await expect(() => {
      expect(Number(creditBody.amount)).toBe(500)
      expect(creditBody.note).toBe('Geste commercial')
    }).toPass()
  })

  test('select statut inline → PATCH sans rechargement de page', async ({ page }) => {
    let patchCalled = false
    await page.route(`**/api/v1/admin/tickets/${ticket.id}/status`, (route) => {
      patchCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...ticket, status: 'in_progress' }) })
    })

    await page.goto(`/support/${ticket.id}`)
    // The status select is inside a labeled section; use the label text to target it
    await page.locator('label').filter({ hasText: /^statut$/i }).locator('..').getByRole('combobox').selectOption('in_progress')

    await expect(() => expect(patchCalled).toBe(true)).toPass()
  })

  test('select agent assigné → PATCH assign', async ({ page }) => {
    let assignCalled = false
    await page.route(`**/api/v1/admin/tickets/${ticket.id}/assign`, (route) => {
      assignCalled = true
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...ticket, assignedTo: 'agt-001', assignedToName: 'Seydou Ndiaye' }) })
    })

    await page.goto(`/support/${ticket.id}`)
    await page.locator('label').filter({ hasText: /agent assigné/i }).locator('..').getByRole('combobox').selectOption('agt-001')

    await expect(() => expect(assignCalled).toBe(true)).toPass()
  })
})
