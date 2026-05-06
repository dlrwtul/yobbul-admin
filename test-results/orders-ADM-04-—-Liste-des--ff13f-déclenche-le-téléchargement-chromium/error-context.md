# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: orders.spec.ts >> ADM-04 — Liste des commandes >> ADM-04 — export XLSX déclenche le téléchargement
- Location: e2e/orders.spec.ts:76:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.waitForEvent: Test timeout of 30000ms exceeded.
=========================== logs ===========================
waiting for event "download"
============================================================
```

# Page snapshot

```yaml
- generic [ref=e2]:
  - generic [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e7]: "Y"
      - heading "Yobbul Admin" [level=1] [ref=e8]
      - paragraph [ref=e9]: Espace de contrôle opérationnel
    - generic [ref=e10]:
      - heading "Connexion" [level=2] [ref=e11]
      - generic [ref=e12]:
        - generic [ref=e13]:
          - generic [ref=e14]: Email
          - textbox "admin@yobbul.sn" [ref=e15]
        - generic [ref=e16]:
          - generic [ref=e17]: Mot de passe
          - textbox "••••••••" [ref=e18]
        - button "Se connecter" [ref=e19] [cursor=pointer]
  - region "Notifications alt+T"
```

# Test source

```ts
  1   | /**
  2   |  * ADM-04  Liste des commandes : pagination côté serveur, filtres multi-statut, export XLSX
  3   |  * ADM-05  Détail commande : timeline, photos, remboursement, note opérateur
  4   |  */
  5   | 
  6   | import { test, expect } from '@playwright/test'
  7   | import { injectAuthState, mockRoute, FIXTURES } from './helpers/api-mock'
  8   | import path from 'path'
  9   | 
  10  | const makeOrderList = (overrides: Record<string, unknown>[] = []) => ({
  11  |   data: [
  12  |     FIXTURES.order,
  13  |     ...overrides.map((o) => ({ ...FIXTURES.order, ...o })),
  14  |   ],
  15  |   total: 1 + overrides.length,
  16  | })
  17  | 
  18  | test.describe('ADM-04 — Liste des commandes', () => {
  19  |   test.beforeEach(async ({ page }) => {
  20  |     await injectAuthState(page)
  21  |     await mockRoute(page, 'GET', '/orders', makeOrderList())
  22  |   })
  23  | 
  24  |   test('affiche le tableau paginé avec les colonnes attendues', async ({ page }) => {
  25  |     await page.goto('/orders')
  26  | 
  27  |     await expect(page.getByRole('columnheader', { name: /^id$/i })).toBeVisible()
  28  |     await expect(page.getByRole('columnheader', { name: /^statut$/i })).toBeVisible()
  29  |     await expect(page.getByRole('columnheader', { name: /^client$/i })).toBeVisible()
  30  |     await expect(page.getByRole('columnheader', { name: /^livreur$/i })).toBeVisible()
  31  |     await expect(page.getByRole('columnheader', { name: /^montant$/i })).toBeVisible()
  32  |     await expect(page.getByRole('columnheader', { name: /créée le/i })).toBeVisible()
  33  | 
  34  |     // At least one data row visible
  35  |     await expect(page.getByText('Fatou Sow')).toBeVisible()
  36  |   })
  37  | 
  38  |   test('filtre par statut "delivered" → requête avec ?status=delivered', async ({ page }) => {
  39  |     let capturedUrl = ''
  40  |     await page.route('**/api/v1/admin/orders**', (route) => {
  41  |       capturedUrl = route.request().url()
  42  |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(makeOrderList()) })
  43  |     })
  44  | 
  45  |     await page.goto('/orders')
  46  |     await page.getByText(/tous les statuts|filtrer/i).first().click()
  47  |     await page.getByText(/livré|delivered/i).click()
  48  | 
  49  |     await expect(() => {
  50  |       expect(capturedUrl).toContain('status')
  51  |     }).toPass()
  52  |   })
  53  | 
  54  |   test('la recherche attend 300 ms avant de déclencher la requête', async ({ page }) => {
  55  |     const calls: number[] = []
  56  |     await page.route('**/api/v1/admin/orders**', (route) => {
  57  |       calls.push(Date.now())
  58  |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(makeOrderList()) })
  59  |     })
  60  | 
  61  |     await page.goto('/orders')
  62  |     const initialCalls = calls.length
  63  | 
  64  |     const searchInput = page.getByPlaceholder(/rechercher|id.*client/i).first()
  65  |     await searchInput.fill('ord')
  66  | 
  67  |     // Should NOT immediately fire
  68  |     await page.waitForTimeout(100)
  69  |     expect(calls.length).toBe(initialCalls)
  70  | 
  71  |     // Should fire after debounce
  72  |     await page.waitForTimeout(350)
  73  |     expect(calls.length).toBeGreaterThan(initialCalls)
  74  |   })
  75  | 
  76  |   test('ADM-04 — export XLSX déclenche le téléchargement', async ({ page }) => {
  77  |     await mockRoute(page, 'GET', '/orders', makeOrderList())
  78  |     await page.goto('/orders')
  79  | 
  80  |     const [download] = await Promise.all([
> 81  |       page.waitForEvent('download'),
      |            ^ Error: page.waitForEvent: Test timeout of 30000ms exceeded.
  82  |       page.getByRole('button', { name: /exporter|xlsx/i }).click(),
  83  |     ])
  84  | 
  85  |     expect(download.suggestedFilename()).toMatch(/\.xlsx$/)
  86  |   })
  87  | 
  88  |   test('pagination : bouton "Suivant" incrémente la page et recharge', async ({ page }) => {
  89  |     // 60 orders → 2 pages of 50
  90  |     await page.route('**/api/v1/admin/orders**', (route) => {
  91  |       const url = new URL(route.request().url())
  92  |       const pg  = parseInt(url.searchParams.get('page') ?? '1')
  93  |       route.fulfill({
  94  |         status: 200,
  95  |         contentType: 'application/json',
  96  |         body: JSON.stringify({ data: [FIXTURES.order], total: 60, page: pg }),
  97  |       })
  98  |     })
  99  | 
  100 |     await page.goto('/orders')
  101 |     await page.getByRole('button', { name: /suivante/i }).click()
  102 |     await expect(page.getByText(/2\s*\/\s*2/)).toBeVisible()
  103 |   })
  104 | })
  105 | 
  106 | // ── ADM-05 ────────────────────────────────────────────────────────────────────
  107 | 
  108 | test.describe('ADM-05 — Détail commande', () => {
  109 |   test.beforeEach(async ({ page }) => {
  110 |     await injectAuthState(page)
  111 |     await mockRoute(page, 'GET', '/orders', makeOrderList())
  112 |     await mockRoute(page, 'GET', `/orders/${FIXTURES.order.id}`, FIXTURES.order)
  113 |     await mockRoute(page, 'POST', `/orders/${FIXTURES.order.id}/refund`, {
  114 |       ...FIXTURES.order, refundedAmount: 1200,
  115 |     })
  116 |     await mockRoute(page, 'POST', `/orders/${FIXTURES.order.id}/notes`, {
  117 |       id: 'note-001', body: 'RAS', createdAt: new Date().toISOString(),
  118 |     })
  119 |   })
  120 | 
  121 |   test('ouvre le modal de détail depuis la liste', async ({ page }) => {
  122 |     await page.goto('/orders')
  123 |     await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()
  124 | 
  125 |     // Modal or detail panel opens
  126 |     await expect(page.getByText('Fatou Sow')).toBeVisible()
  127 |     await expect(page.getByText('Ibrahima Ba')).toBeVisible()
  128 |     await expect(page.getByText(/1\s*200.*FCFA/)).toBeVisible()
  129 |   })
  130 | 
  131 |   test('timeline affiche les étapes de la commande', async ({ page }) => {
  132 |     await page.goto('/orders')
  133 |     await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()
  134 | 
  135 |     await expect(page.getByText(/en attente|pending/i)).toBeVisible()
  136 |     await expect(page.getByText(/livré|delivered/i)).toBeVisible()
  137 |   })
  138 | 
  139 |   test('dialogue de remboursement : saisie montant + raison → appel API', async ({ page }) => {
  140 |     let refundCalled = false
  141 |     await page.route(`**/api/v1/admin/orders/${FIXTURES.order.id}/refund`, (route) => {
  142 |       refundCalled = true
  143 |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...FIXTURES.order, refundedAmount: 1200 }) })
  144 |     })
  145 | 
  146 |     await page.goto('/orders')
  147 |     await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()
  148 | 
  149 |     // Open refund dialog
  150 |     await page.getByRole('button', { name: /rembourser/i }).click()
  151 |     await expect(page.getByText(/montant.*remboursement|rembourser/i)).toBeVisible()
  152 | 
  153 |     // Montant input in the refund dialog (label is a sibling, not a for-linked label)
  154 |     await page.locator('input[type="number"]').first().fill('1200')
  155 |     await page.getByRole('button', { name: /confirmer le remboursement/i }).click()
  156 | 
  157 |     await expect(() => expect(refundCalled).toBe(true)).toPass()
  158 |     await expect(page.getByText(/remboursement initié avec succès/i)).toBeVisible()
  159 |   })
  160 | 
  161 |   test('ajout d\'une note opérateur', async ({ page }) => {
  162 |     let noteCalled = false
  163 |     await page.route(`**/api/v1/admin/orders/${FIXTURES.order.id}/notes`, (route) => {
  164 |       noteCalled = true
  165 |       route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: 'note-001', body: 'RAS', createdAt: new Date().toISOString() }) })
  166 |     })
  167 | 
  168 |     await page.goto('/orders')
  169 |     await page.getByText(FIXTURES.order.id.slice(0, 8)).first().click()
  170 | 
  171 |     await page.getByPlaceholder(/ajouter une note interne/i).fill('RAS')
  172 |     await page.getByRole('button', { name: /envoyer/i }).click()
  173 | 
  174 |     await expect(() => expect(noteCalled).toBe(true)).toPass()
  175 |   })
  176 | })
  177 | 
```