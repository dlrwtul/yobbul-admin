# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: finance.spec.ts >> ADM-10 — Finances >> virement individuel → POST /payouts/trigger avec driverId
- Location: e2e/finance.spec.ts:122:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /virements/i })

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
  30  | 
  31  | const promo = {
  32  |   id: 'prm-001', code: 'BIENVENUE20',
  33  |   type: 'percent' as const, value: 20,
  34  |   usageLimit: 100, usageCount: 42,
  35  |   conversionRate: 0.65,
  36  |   expiresAt: '2024-12-31', targeting: 'new_users' as const,
  37  |   active: true, createdAt: '2024-01-01T00:00:00Z',
  38  | }
  39  | 
  40  | test.describe('ADM-10 — Finances', () => {
  41  |   test.beforeEach(async ({ page }) => {
  42  |     await injectAuthState(page)
  43  |     await mockRoute(page, 'GET', '/finance/kpis',              FIXTURES.financeKpis)
  44  |     await mockRoute(page, 'GET', '/finance/revenue-chart',     revenueChart)
  45  |     await mockRoute(page, 'GET', '/finance/transactions',      { data: [transaction], total: 1 })
  46  |     await mockRoute(page, 'GET', '/finance/payouts/pending',   [pendingPayout])
  47  |     await mockRoute(page, 'POST', '/finance/payouts/trigger',  { status: 'pending' })
  48  |     await mockRoute(page, 'POST', '/finance/payouts/trigger-all', { triggered: 1 })
  49  |     await mockRoute(page, 'GET', '/finance/promos',            { data: [promo], total: 1 })
  50  |     await mockRoute(page, 'POST', '/finance/promos',           { ...promo, id: 'prm-002', code: 'NOEL30' })
  51  |     await mockRoute(page, 'PATCH', `/finance/promos/${promo.id}/disable`, {})
  52  |   })
  53  | 
  54  |   test('onglet Vue d\'ensemble : 6 KPI cards avec valeurs formatées', async ({ page }) => {
  55  |     await page.goto('/finance')
  56  | 
  57  |     await expect(page.getByText(/245.*000/)).toBeVisible()   // dailyRevenue
  58  |     await expect(page.getByText(/5.*820.*000/)).toBeVisible() // monthlyRevenue
  59  |     await expect(page.getByText(/FCFA/i).first()).toBeVisible()
  60  |   })
  61  | 
  62  |   test('graphique Recharts LineChart rendu avec axes', async ({ page }) => {
  63  |     await page.goto('/finance')
  64  |     await expect(page.locator('svg').first()).toBeVisible()
  65  |   })
  66  | 
  67  |   test('deltas positifs en vert, négatifs en rouge', async ({ page }) => {
  68  |     await mockRoute(page, 'GET', '/finance/kpis', {
  69  |       ...FIXTURES.financeKpis,
  70  |       dailyDelta: -5.2,
  71  |     })
  72  |     await page.goto('/finance')
  73  |     await expect(page.getByText(/-5[.,]2\s*%/)).toBeVisible()
  74  |     // Negative delta cell has red color class
  75  |     const cell = page.getByText(/-5[.,]2\s*%/)
  76  |     await expect(cell).toHaveClass(/red|error/)
  77  |   })
  78  | 
  79  |   test('onglet Transactions : colonnes référence, type, statut, montant', async ({ page }) => {
  80  |     await page.goto('/finance')
  81  |     await page.getByRole('button', { name: /transactions/i }).click()
  82  | 
  83  |     await expect(page.getByText('WAV-20240115-001')).toBeVisible()
  84  |     await expect(page.getByText(/paiement commande/i)).toBeVisible()
  85  |     await expect(page.getByText(/succès/i)).toBeVisible()
  86  |     await expect(page.getByText(/1.*200.*FCFA/)).toBeVisible()
  87  |   })
  88  | 
  89  |   test('filtre par type → requête avec ?type=order_payment', async ({ page }) => {
  90  |     let capturedUrl = ''
  91  |     await page.route('**/api/v1/admin/finance/transactions**', (route) => {
  92  |       capturedUrl = route.request().url()
  93  |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [transaction], total: 1 }) })
  94  |     })
  95  | 
  96  |     await page.goto('/finance')
  97  |     await page.getByRole('button', { name: /transactions/i }).click()
  98  |     await page.locator('label').filter({ hasText: /^type$/i }).locator('..').getByRole('combobox').selectOption('order_payment')
  99  | 
  100 |     await expect(() => expect(capturedUrl).toContain('type=order_payment')).toPass()
  101 |   })
  102 | 
  103 |   test('export XLSX déclenche le téléchargement', async ({ page }) => {
  104 |     await page.goto('/finance')
  105 |     await page.getByRole('button', { name: /transactions/i }).click()
  106 | 
  107 |     const [download] = await Promise.all([
  108 |       page.waitForEvent('download'),
  109 |       page.getByRole('button', { name: /exporter/i }).click(),
  110 |     ])
  111 |     expect(download.suggestedFilename()).toMatch(/transactions.*\.xlsx$/)
  112 |   })
  113 | 
  114 |   test('onglet Virements : livreurs éligibles (solde ≥ 2000 FCFA) affichés', async ({ page }) => {
  115 |     await page.goto('/finance')
  116 |     await page.getByRole('button', { name: /virements/i }).click()
  117 | 
  118 |     await expect(page.getByText('Ibrahima Ba')).toBeVisible()
  119 |     await expect(page.getByText(/5.*000.*FCFA/)).toBeVisible()
  120 |   })
  121 | 
  122 |   test('virement individuel → POST /payouts/trigger avec driverId', async ({ page }) => {
  123 |     let triggerBody: Record<string, unknown> = {}
  124 |     await page.route('**/api/v1/admin/finance/payouts/trigger', (route) => {
  125 |       triggerBody = route.request().postDataJSON() as Record<string, unknown>
  126 |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'pending' }) })
  127 |     })
  128 | 
  129 |     await page.goto('/finance')
> 130 |     await page.getByRole('button', { name: /virements/i }).click()
      |                                                            ^ Error: locator.click: Test timeout of 30000ms exceeded.
  131 |     await page.getByRole('button', { name: /^virer$/i }).first().click()
  132 | 
  133 |     await expect(() => expect(triggerBody.driverId).toBe('drv-001')).toPass()
  134 |   })
  135 | 
  136 |   test('Virer tout : dialogue de confirmation → POST trigger-all', async ({ page }) => {
  137 |     let triggerAllCalled = false
  138 |     await page.route('**/api/v1/admin/finance/payouts/trigger-all', (route) => {
  139 |       triggerAllCalled = true
  140 |       route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ triggered: 1 }) })
  141 |     })
  142 | 
  143 |     await page.goto('/finance')
  144 |     await page.getByRole('button', { name: /virements/i }).click()
  145 |     await page.getByRole('button', { name: /virer tout/i }).click()
  146 | 
  147 |     // Confirmation dialog
  148 |     await expect(page.getByText(/irréversible|confirmer/i)).toBeVisible()
  149 |     await page.getByRole('button', { name: /confirmer/i }).click()
  150 | 
  151 |     await expect(() => expect(triggerAllCalled).toBe(true)).toPass()
  152 |     await expect(page.getByText(/1 virement.*déclenché/i)).toBeVisible()
  153 |   })
  154 | })
  155 | 
  156 | // ── ADM-11 ────────────────────────────────────────────────────────────────────
  157 | 
  158 | test.describe('ADM-11 — Codes promo', () => {
  159 |   test.beforeEach(async ({ page }) => {
  160 |     await injectAuthState(page)
  161 |     await mockRoute(page, 'GET', '/finance/kpis',    FIXTURES.financeKpis)
  162 |     await mockRoute(page, 'GET', '/finance/revenue-chart', [])
  163 |     await mockRoute(page, 'GET', '/finance/promos',  { data: [promo], total: 1 })
  164 |     await mockRoute(page, 'POST', '/finance/promos', { ...promo, id: 'prm-002', code: 'NOEL30', value: 30, type: 'percent', active: true, createdAt: new Date().toISOString(), usageCount: 0, conversionRate: 0, expiresAt: null, targeting: 'all', usageLimit: null })
  165 |     await mockRoute(page, 'PATCH', `/finance/promos/${promo.id}/disable`, {})
  166 |   })
  167 | 
  168 |   test('liste les codes promo avec code, type, valeur, taux de conversion', async ({ page }) => {
  169 |     await page.goto('/finance')
  170 |     await page.getByRole('button', { name: /codes promo/i }).click()
  171 | 
  172 |     await expect(page.getByText('BIENVENUE20')).toBeVisible()
  173 |     await expect(page.getByText(/20\s*%/)).toBeVisible()
  174 |     await expect(page.getByText(/42/)).toBeVisible() // usageCount
  175 |     await expect(page.getByText(/65/)).toBeVisible() // conversionRate
  176 |   })
  177 | 
  178 |   test('formulaire de création : 6 champs → POST /promos', async ({ page }) => {
  179 |     let createBody: Record<string, unknown> = {}
  180 |     await page.route('**/api/v1/admin/finance/promos', (route) => {
  181 |       if (route.request().method() === 'POST') {
  182 |         createBody = route.request().postDataJSON() as Record<string, unknown>
  183 |         route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ ...promo, id: 'prm-002', code: 'NOEL30' }) })
  184 |       } else {
  185 |         route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [promo], total: 1 }) })
  186 |       }
  187 |     })
  188 | 
  189 |     await page.goto('/finance')
  190 |     await page.getByRole('button', { name: /codes promo/i }).click()
  191 |     await page.getByRole('button', { name: /nouveau code/i }).click()
  192 | 
  193 |     // Fill the 6 fields
  194 |     await page.getByPlaceholder(/EX: BIENVENUE20/i).fill('NOEL30')
  195 |     await page.locator('label').filter({ hasText: /^type$/i }).locator('..').getByRole('combobox').selectOption('percent')
  196 |     await page.locator('label').filter({ hasText: /^valeur/i }).locator('..').locator('input[type="number"]').fill('30')
  197 |     await page.locator('label').filter({ hasText: /limite/i }).locator('..').locator('input[type="number"]').fill('200')
  198 |     await page.locator('label').filter({ hasText: /expiration/i }).locator('..').locator('input[type="date"]').fill('2024-12-31')
  199 |     await page.locator('label').filter({ hasText: /ciblage/i }).locator('..').getByRole('combobox').selectOption('all')
  200 | 
  201 |     await page.getByRole('button', { name: /^créer$/i }).click()
  202 | 
  203 |     await expect(() => {
  204 |       expect(createBody.code).toBe('NOEL30')
  205 |       expect(createBody.value).toBe(30)
  206 |       expect(createBody.type).toBe('percent')
  207 |     }).toPass()
  208 |     await expect(page.getByText(/créé/i)).toBeVisible()
  209 |   })
  210 | 
  211 |   test('validation : bouton Créer désactivé si code vide', async ({ page }) => {
  212 |     await page.goto('/finance')
  213 |     await page.getByRole('button', { name: /codes promo/i }).click()
  214 |     await page.getByRole('button', { name: /nouveau code/i }).click()
  215 | 
  216 |     // Fill value but not code
  217 |     await page.locator('label').filter({ hasText: /^valeur/i }).locator('..').locator('input[type="number"]').fill('20')
  218 |     await expect(page.getByRole('button', { name: /^créer$/i })).toBeDisabled()
  219 |   })
  220 | 
  221 |   test('désactivation d\'un code actif → PATCH /disable + badge "Désactivé"', async ({ page }) => {
  222 |     let disableCalled = false
  223 |     await page.route(`**/api/v1/admin/finance/promos/${promo.id}/disable`, (route) => {
  224 |       disableCalled = true
  225 |       route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
  226 |     })
  227 |     // After disable, return inactive promo
  228 |     await page.route('**/api/v1/admin/finance/promos**', (route) => {
  229 |       if (route.request().method() === 'GET') {
  230 |         route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [{ ...promo, active: false }], total: 1 }) })
```